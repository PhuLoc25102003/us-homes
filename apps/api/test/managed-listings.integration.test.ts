import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

const geocoding = { locate: vi.fn() };
const webCache = { refresh: vi.fn() };
let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp({}, {}, { geocoding, webCache });
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  geocoding.locate.mockReset().mockResolvedValue(null);
  webCache.refresh.mockReset().mockResolvedValue(undefined);
  await resetDatabase(prisma);
});
afterAll(() => app.close());

const URL = '/api/v1/listings';
const HOME = {
  type: 'condo',
  priceUsd: 700_000,
  beds: 2,
  baths: 2,
  addressLine: '5 Market St',
  city: 'San Jose',
  state: 'CA',
  postalCode: '95113',
};
const POINT = { latitude: 37.33, longitude: -121.89 };
const stored = (id: string) => prisma.listing.findUniqueOrThrow({ where: { id } });

/** Hai công ty: A có hai agent và một quản lý, B có một agent và một quản lý. */
async function twoBrokerages() {
  const [a, b] = [await createBrokerage(app), await createBrokerage(app)];
  const staff = (role: 'AGENT' | 'BROKER_ADMIN', brokerageId: string) =>
    createUser(app, { role, brokerageId });
  const agentA = await staff('AGENT', a.id);
  const home = await createListing(app, { agentId: agentA.id, brokerageId: a.id });
  return {
    a,
    home,
    agentA,
    colleagueA: await staff('AGENT', a.id),
    managerA: await staff('BROKER_ADMIN', a.id),
    agentB: await staff('AGENT', b.id),
    managerB: await staff('BROKER_ADMIN', b.id),
    admin: await createUser(app, { role: 'ADMIN' }),
  };
}

describe('danh sách nhà của công ty', () => {
  it('khách nhận 401, người mua nhận 403', async () => {
    const buyer = await createUser(app);
    for (const path of [`${URL}/managed`, `${URL}/managed/any`]) {
      await http().get(path).expect(401);
      await http().get(path).set(buyer.auth).expect(403);
    }
  });

  it('công ty B không thấy nhà của công ty A, canEdit đúng theo người gọi', async () => {
    const { home, agentA, colleagueA, managerA, agentB, managerB, admin } = await twoBrokerages();
    const seen = async ({ auth }: { auth: { cookie: string; origin: string } }) => {
      const { body } = await http().get(`${URL}/managed`).set(auth).expect(200);
      return (body.data as { id: string; canEdit: boolean }[]).map((row) => [row.id, row.canEdit]);
    };
    expect(await seen(agentA)).toEqual([[home.id, true]]);
    expect(await seen(colleagueA)).toEqual([[home.id, false]]);
    expect(await seen(managerA)).toEqual([[home.id, true]]);
    expect(await seen(admin)).toEqual([[home.id, true]]);
    expect(await seen(agentB)).toEqual([]);
    expect(await seen(managerB)).toEqual([]);
  });

  it('kèm số người lưu và số khách, không cho biết là ai', async () => {
    const { home, agentA } = await twoBrokerages();
    const buyer = await createUser(app);
    await prisma.savedHome.create({ data: { userId: buyer.id, listingId: home.id } });
    for (const name of ['Ann', 'Bob']) {
      await prisma.lead.create({
        data: { listingId: home.id, name, email: 'secret@example.com' },
      });
    }
    const { body } = await http().get(`${URL}/managed`).set(agentA.auth).expect(200);
    expect(body.data[0]).toMatchObject({ savedCount: 1, leadCount: 2 });
    expect(JSON.stringify(body)).not.toMatch(/secret|Ann|user-\d/);
  });

  it('hai người chưa thuộc công ty nào không thấy nhà của nhau', async () => {
    const [one, two] = [
      await createUser(app, { role: 'AGENT' }),
      await createUser(app, { role: 'AGENT' }),
    ];
    await createListing(app, { agentId: one.id });
    const { body } = await http().get(`${URL}/managed`).set(two.auth).expect(200);
    expect(body.data).toEqual([]);
  });

  it('có mọi trạng thái, lọc được, bỏ nhà đã gỡ, cursor không lặp không sót', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const listedAt = new Date('2026-01-01');
    for (const status of ['active', 'pending', 'sold', 'sold'] as const) {
      await createListing(app, { agentId: agent.id, status, listedAt });
    }
    await createListing(app, { agentId: agent.id, deletedAt: new Date() });
    const page = async (query: object) =>
      (await http().get(`${URL}/managed`).query(query).set(agent.auth).expect(200)).body;

    expect((await page({ status: 'sold' })).data).toHaveLength(2);
    const first = await page({ limit: 3 });
    const second = await page({ limit: 3, cursor: first.meta.nextCursor });
    expect(second.meta.nextCursor).toBeNull();
    const ids = [...first.data, ...second.data].map((row: { id: string }) => row.id);
    expect(new Set(ids).size).toBe(4);
  });
});

describe('quyền sửa nhà', () => {
  it('agent của mình và quản lý cùng công ty được; đồng nghiệp và công ty khác thì không', async () => {
    const { home, agentA, colleagueA, managerA, agentB, managerB, admin } = await twoBrokerages();
    for (const { auth } of [agentA, managerA, admin]) {
      await http().get(`${URL}/managed/${home.id}`).set(auth).expect(200);
      await http().patch(`${URL}/${home.id}`).set(auth).send({ status: 'pending' }).expect(200);
    }
    for (const { auth } of [colleagueA, agentB, managerB]) {
      await http().get(`${URL}/managed/${home.id}`).set(auth).expect(403);
      await http().patch(`${URL}/${home.id}`).set(auth).send({ priceUsd: 1 }).expect(403);
      await http().delete(`${URL}/${home.id}`).set(auth).expect(403);
    }
    expect(await stored(home.id)).toMatchObject({ priceUsd: 500_000, deletedAt: null });
  });

  it('quản lý chưa thuộc công ty nào không sửa được nhà không có công ty', async () => {
    const manager = await createUser(app, { role: 'BROKER_ADMIN' });
    const home = await createListing(app);
    await http().delete(`${URL}/${home.id}`).set(manager.auth).expect(403);
  });

  it('nhà không tồn tại hoặc đã gỡ trả 404, kể cả với ADMIN', async () => {
    const admin = await createUser(app, { role: 'ADMIN' });
    const gone = await createListing(app, { deletedAt: new Date() });
    for (const id of ['missing', gone.id]) {
      await http().patch(`${URL}/${id}`).set(admin.auth).send({ priceUsd: 1 }).expect(404);
      await http().delete(`${URL}/${id}`).set(admin.auth).expect(404);
    }
  });
});

describe('thêm và sửa nhà', () => {
  it('tự tìm toạ độ theo địa chỉ, ghi tên công ty, làm mới trang công khai', async () => {
    const { a, agentA } = await twoBrokerages();
    geocoding.locate.mockResolvedValue(POINT);
    const { body } = await http().post(URL).set(agentA.auth).send(HOME).expect(201);
    expect(await stored(body.data.id)).toMatchObject({
      ...POINT,
      brokerageId: a.id,
      listingBrokerageName: a.name,
      status: 'active',
    });
    expect(webCache.refresh).toHaveBeenCalledWith(['listings']);
  });

  it('không tìm ra địa chỉ thì trả 422; gửi kèm toạ độ thì lưu được', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const { body } = await http().post(URL).set(agent.auth).send(HOME).expect(422);
    expect(body.error.code).toBe('ADDRESS_NOT_LOCATED');
    expect(await prisma.listing.count()).toBe(0);
    await http()
      .post(URL)
      .set(agent.auth)
      .send({ ...HOME, ...POINT })
      .expect(201);
  });

  it('đổi giá giữ nguyên mô tả và toạ độ; gửi null thì xoá diện tích', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const home = await createListing(app, { agentId: agent.id, description: 'Sunny', sqft: 900 });
    const change = { priceUsd: 450_000, sqft: null, addressLine: home.addressLine };
    await http().patch(`${URL}/${home.id}`).set(agent.auth).send(change).expect(200);
    expect(await stored(home.id)).toMatchObject({
      priceUsd: 450_000,
      description: 'Sunny',
      sqft: null,
      latitude: home.latitude,
    });
    expect(geocoding.locate).not.toHaveBeenCalled();
  });

  it('đổi địa chỉ thì tìm lại toạ độ, không tìm ra thì không lưu gì', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const home = await createListing(app, { agentId: agent.id });
    const move = (addressLine: string) =>
      http().patch(`${URL}/${home.id}`).set(agent.auth).send({ addressLine });

    await move('Nowhere 1').expect(422);
    expect((await stored(home.id)).addressLine).toBe(home.addressLine);

    geocoding.locate.mockResolvedValue(POINT);
    await move('9 New St').expect(200);
    expect(geocoding.locate).toHaveBeenLastCalledWith(
      expect.objectContaining({ addressLine: '9 New St', city: 'San Jose', postalCode: '95112' }),
    );
    expect(await stored(home.id)).toMatchObject({ addressLine: '9 New St', ...POINT });
  });

  it('gỡ nhà làm mới trang công khai và ghi AuditLog', async () => {
    const { home, managerA } = await twoBrokerages();
    await http().delete(`${URL}/${home.id}`).set(managerA.auth).expect(204);
    expect(webCache.refresh).toHaveBeenCalledWith(['listings']);
    expect(await prisma.auditLog.findMany()).toEqual([
      expect.objectContaining({ action: 'listing.delete', actorId: managerA.id }),
    ]);
  });
});
