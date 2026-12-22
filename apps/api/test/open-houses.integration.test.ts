import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { toInstants, weekendIn } from '../src/modules/listings/open-house-times';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const HOUR = 3_600_000;
const fromNow = (hours: number) => new Date(Date.now() + hours * HOUR);
const day = (offset: number) =>
  fromNow(offset * 24)
    .toISOString()
    .slice(0, 10);
const slot = (date = day(3)) => ({
  date,
  startTime: '13:00',
  endTime: '15:30',
  timeZone: 'America/Chicago',
});

async function setUp() {
  const agent = await createUser(app, { role: 'AGENT' });
  const home = await createListing(app, { agentId: agent.id });
  return { agent, home, url: `/api/v1/listings/${home.id}/open-houses` };
}
const plan = (listingId: string, startsIn: number, endsIn: number) =>
  prisma.openHouse.create({
    data: {
      listingId,
      startsAt: fromNow(startsIn),
      endsAt: fromNow(endsIn),
      timeZone: 'America/Chicago',
    },
  });

describe('giờ mở cửa', () => {
  it('đổi giờ địa phương theo giờ mùa hè và mùa đông', () => {
    const at = (date: string) => toInstants({ ...slot(date), timeZone: 'America/Chicago' });
    expect(at('2026-01-10').startsAt.toISOString()).toBe('2026-01-10T19:00:00.000Z');
    expect(at('2026-07-10').endsAt.toISOString()).toBe('2026-07-10T20:30:00.000Z');
  });

  it('cuối tuần tính theo múi giờ của căn nhà', () => {
    const range = (now: string, zone: 'America/New_York' | 'Pacific/Honolulu') => {
      const { from, to } = weekendIn(zone, new Date(now));
      return [from.toISOString(), to.toISOString()];
    };
    // Thứ tư.
    expect(range('2026-01-07T12:00:00Z', 'America/New_York')).toEqual([
      '2026-01-10T05:00:00.000Z',
      '2026-01-12T05:00:00.000Z',
    ]);
    // Đang là chủ nhật: phần đã qua không tính.
    expect(range('2026-01-11T18:00:00Z', 'America/New_York')).toEqual([
      '2026-01-11T18:00:00.000Z',
      '2026-01-12T05:00:00.000Z',
    ]);
    // New York đã sang thứ hai, Honolulu vẫn là chủ nhật.
    expect(range('2026-01-12T06:00:00Z', 'America/New_York')[0]).toBe('2026-01-17T05:00:00.000Z');
    expect(range('2026-01-12T06:00:00Z', 'Pacific/Honolulu')[1]).toBe('2026-01-12T10:00:00.000Z');
  });
});

describe('quản lý lịch mở cửa', () => {
  it('khách nhận 401; người mua và agent khác nhận 403, không đổi được gì', async () => {
    const { home, url } = await setUp();
    const { id } = await plan(home.id, 24, 26);
    const buyer = await createUser(app);
    const other = await createUser(app, { role: 'AGENT' });
    await http().get(url).expect(401);
    for (const { auth } of [buyer, other]) {
      await http().get(url).set(auth).expect(403);
      await http().post(url).set(auth).send(slot()).expect(403);
      await http().delete(`${url}/${id}`).set(auth).expect(403);
    }
    expect(await prisma.openHouse.count()).toBe(1);
  });

  it('thêm, xem, xoá; gửi hai lần chỉ có một buổi', async () => {
    const { agent, home, url } = await setUp();
    const { body } = await http().post(url).set(agent.auth).send(slot()).expect(201);
    await http().post(url).set(agent.auth).send(slot()).expect(201);
    await plan(home.id, -5, -3);
    const list = await http().get(url).set(agent.auth).expect(200);
    expect(list.body.data).toEqual([body.data]);
    expect(body.data).toMatchObject({ timeZone: 'America/Chicago' });
    await http().delete(`${url}/${body.data.id}`).set(agent.auth).expect(204);
    await http().delete(`${url}/${body.data.id}`).set(agent.auth).expect(404);
  });

  it('không xoá được buổi của nhà khác qua nhà của mình', async () => {
    const { agent, url } = await setUp();
    const { id } = await plan((await createListing(app)).id, 24, 26);
    await http().delete(`${url}/${id}`).set(agent.auth).expect(404);
    expect(await prisma.openHouse.count()).toBe(1);
  });

  it('chặn giờ sai, ngày đã qua, quá xa và quá 10 buổi', async () => {
    const { agent, home, url } = await setUp();
    const post = (body: object) => http().post(url).set(agent.auth).send(body);
    await post({ ...slot(), endTime: '13:00' }).expect(400);
    await post({ ...slot(), date: '2026-02-30' }).expect(400);
    await post({ ...slot(), timeZone: 'Asia/Saigon' }).expect(400);
    for (const date of [day(-2), day(95)]) {
      const { body } = await post(slot(date)).expect(422);
      expect(body.error.code).toBe('OPEN_HOUSE_DATE');
    }
    for (let index = 1; index <= 10; index++) await plan(home.id, index * 24, index * 24 + 1);
    const { body } = await post({ ...slot(), startTime: '09:07' }).expect(422);
    expect(body.error.code).toBe('OPEN_HOUSE_LIMIT');
  });
});

describe('lịch mở cửa trên trang công khai', () => {
  it('thẻ nhà có buổi gần nhất chưa qua, trang nhà có mọi buổi; nhà đã bán thì ẩn', async () => {
    const { home } = await setUp();
    await plan(home.id, -5, -3);
    const later = await plan(home.id, 48, 50);
    const now = await plan(home.id, -1, 1);
    const read = async () => {
      const { body } = await http().get(`/api/v1/listings/${home.id}`).expect(200);
      return [
        body.data.nextOpenHouse?.id,
        body.data.openHouses.map(({ id }: { id: string }) => id),
      ];
    };
    expect(await read()).toEqual([now.id, [now.id, later.id]]);
    const list = await http().get('/api/v1/listings').expect(200);
    expect(list.body.data[0].nextOpenHouse.id).toBe(now.id);
    await prisma.listing.update({ where: { id: home.id }, data: { status: 'sold' } });
    expect(await read()).toEqual([undefined, []]);
  });

  it('lọc nhà mở cửa cuối tuần này', async () => {
    const { from, to } = weekendIn('America/Chicago');
    const add = async (addressLine: string, startsAt: Date, endsAt: Date) => {
      const { id } = await createListing(app, { addressLine });
      await prisma.openHouse.create({
        data: { listingId: id, startsAt, endsAt, timeZone: 'America/Chicago' },
      });
    };
    await add('weekend', from, to);
    await add('later', to, new Date(+to + HOUR));
    await createListing(app, { addressLine: 'none' });
    const { body } = await http().get('/api/v1/listings?openHouse=weekend').expect(200);
    expect(body.data.map((home: { addressLine: string }) => home.addressLine)).toEqual(['weekend']);
    await http().get('/api/v1/listings?openHouse=never').expect(400);
  });
});
