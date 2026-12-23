import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const DAY = 86_400_000;
const day = (offset: number) =>
  new Date(new Date(Date.now() + offset * DAY).toISOString().slice(0, 10));

async function setUp() {
  const { id: brokerageId } = await createBrokerage(app);
  const agent = await createUser(app, { role: 'AGENT', brokerageId });
  const home = await createListing(app, { agentId: agent.id, brokerageId });
  const url = `/api/v1/listings/${home.id}/report-link`;
  const share = async () => {
    const { body } = await http().post(url).set(agent.auth).expect(201);
    return body.data.token as string;
  };
  const lead = (data: Partial<Prisma.LeadUncheckedCreateInput> = {}) =>
    prisma.lead.create({
      data: {
        listingId: home.id,
        brokerageId,
        assignedAgentId: agent.id,
        name: 'Secret Client',
        email: 'client@example.com',
        message: 'Secret words',
        ...data,
      },
    });
  return { brokerageId, agent, home, url, share, lead };
}
const open = (token: string) => http().post('/api/v1/home-report').send({ token });

describe('/listings/:id/report-link', () => {
  it('khách nhận 401; người mua, agent khác và quản lý công ty khác nhận 403', async () => {
    const { brokerageId, url } = await setUp();
    const other = await createBrokerage(app);
    const outsiders = [
      await createUser(app),
      await createUser(app, { role: 'AGENT', brokerageId }),
      await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id }),
    ];
    for (const method of ['get', 'post', 'delete'] as const) {
      await http()[method](url).set({ origin: 'http://localhost:3000' }).expect(401);
      for (const { auth } of outsiders) await http()[method](url).set(auth).expect(403);
    }
    expect(await prisma.listingReportLink.count()).toBe(0);
  });

  it('quản lý cùng công ty chia sẻ được, database chỉ giữ mã đã băm, có ghi lịch sử', async () => {
    const { brokerageId, home, url } = await setUp();
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    const before = await http().get(url).set(manager.auth).expect(200);
    expect(before.body.data).toBeNull();
    const { body } = await http().post(url).set(manager.auth).expect(201);
    const after = await http().get(url).set(manager.auth).expect(200);
    expect(after.body.data).toEqual({ createdAt: expect.any(String) });
    const row = await prisma.listingReportLink.findUniqueOrThrow({ where: { listingId: home.id } });
    expect(JSON.stringify(row)).not.toContain(body.data.token);
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'listing.report.share' },
    });
    expect(log).toMatchObject({ actorId: manager.id, brokerageId, entityId: home.id });
    expect(JSON.stringify(log)).not.toContain(body.data.token);
  });

  it('tạo link mới thì link cũ hết chạy; ngừng chia sẻ thì link hết chạy ngay', async () => {
    const { agent, url, share } = await setUp();
    const first = await share();
    const second = await share();
    expect((await open(first).expect(400)).body.error.code).toBe('LINK_INVALID');
    await open(second).expect(200);
    await http().delete(url).set(agent.auth).expect(204);
    await open(second).expect(400);
    await http().delete(url).set(agent.auth).expect(204);
    expect(await prisma.auditLog.count({ where: { action: 'listing.report.stop' } })).toBe(1);
  });
});

describe('POST /home-report', () => {
  it('chỉ đếm của đúng căn nhà, không lộ tên hay nội dung tin', async () => {
    const { agent, home, share, lead } = await setUp();
    const other = await createListing(app, { agentId: agent.id });
    const buyer = await createUser(app, { displayName: 'Secret Saver' });
    const note = 'Secret note';
    await prisma.savedHome.createMany({
      data: [home.id, other.id].map((listingId) => ({ userId: buyer.id, listingId, note })),
    });
    await lead();
    await lead({ createdAt: new Date(Date.now() - 200 * DAY) });
    await lead({ tourDate: day(3), tourPart: 'evening' });
    await lead({ listingId: other.id });

    const { body, text } = await open(await share()).expect(200);
    expect(body.data).toMatchObject({
      home: { id: home.id, addressLine: home.addressLine },
      savedCount: 1,
      messageCount: 3,
      tourCount: 1,
      tours: {
        count: 1,
        next: [{ date: day(3).toISOString().slice(0, 10), part: 'evening' }],
      },
    });
    // Tin 200 ngày trước nằm ngoài 12 tuần.
    expect(body.data.weeks).toHaveLength(12);
    expect(body.data.weeks.at(-1)).toMatchObject({ saved: 1, messages: 2 });
    expect(text).not.toContain('Secret');
    expect(text).not.toContain('client@example.com');
  });

  it('nhiều buổi hẹn thì chỉ liệt kê 5 buổi gần nhất; buổi đã qua và tin đã đóng không tính', async () => {
    const { share, lead } = await setUp();
    for (const offset of [9, 3, 4, 5, 6, 7, 8]) {
      await lead({ tourDate: day(offset), tourPart: 'morning' });
    }
    await lead({ tourDate: day(-5), tourPart: 'morning' });
    await lead({ tourDate: day(2), tourPart: 'morning', status: 'closed' });
    const { body } = await open(await share()).expect(200);
    expect(body.data.tourCount).toBe(9);
    expect(body.data.tours.count).toBe(7);
    expect(body.data.tours.next.map(({ date }: { date: string }) => date)).toEqual(
      [3, 4, 5, 6, 7].map((offset) => day(offset).toISOString().slice(0, 10)),
    );
  });

  it('nhà đã gỡ thì link ngừng chạy; mã bịa hoặc trống bị từ chối', async () => {
    const { home, share } = await setUp();
    const token = await share();
    await prisma.listing.update({ where: { id: home.id }, data: { deletedAt: new Date() } });
    await open(token).expect(400);
    await open('made-up').expect(400);
    await open('').expect(400);
  });
});
