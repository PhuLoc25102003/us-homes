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
    const { home, agentA, colleagueA, managerA } = await twoBrokerages();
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

    // Quản lý thấy số của cả công ty, đồng nghiệp thì không, kể cả trong file tải về.
    const seen = async (path: string, { auth }: typeof agentA) =>
      http().get(`${URL}/${path}`).set(auth).expect(200);
    expect((await seen('managed', managerA)).body.data[0]).toMatchObject({ leadCount: 2 });
    expect((await seen('managed', colleagueA)).body.data[0]).toMatchObject({
      savedCount: null,
      leadCount: null,
    });
    expect((await seen('export', agentA)).text.trim()).toMatch(/,2,1$/);
    expect((await seen('export', colleagueA)).text.trim()).toMatch(/,,$/);
  });

  it('mỗi nhà một số riêng ở mọi trang, chưa ai hỏi thì là 0', async () => {
    const { a, agentA } = await twoBrokerages();
    await prisma.listing.deleteMany();
    const buyers = [await createUser(app), await createUser(app)];
    /** Căn thứ `n` có `n` tin nhắn và nhiều nhất hai người lưu, căn sau cũ hơn căn trước. */
    for (const n of [0, 1, 2, 3]) {
      const { id: listingId } = await createListing(app, {
        agentId: agentA.id,
        brokerageId: a.id,
        listedAt: new Date(Date.UTC(2026, 0, 9 - n)),
      });
      await prisma.lead.createMany({
        data: Array.from({ length: n }, () => ({ listingId, name: 'Ann' })),
      });
      await prisma.savedHome.createMany({
        data: buyers.slice(0, n).map(({ id: userId }) => ({ userId, listingId })),
      });
    }
    const seen = async (query: object) =>
      (await http().get(`${URL}/managed`).query(query).set(agentA.auth).expect(200)).body.data.map(
        (row: { savedCount: number; leadCount: number }) => [row.leadCount, row.savedCount],
      );
    expect(await seen({ limit: 2 })).toEqual([
      [0, 0],
      [1, 1],
    ]);
    expect(await seen({ limit: 2, page: 2 })).toEqual([
      [2, 2],
      [3, 2],
    ]);
    expect(await seen({ limit: 2, sort: 'messages' })).toEqual([
      [3, 2],
      [2, 2],
    ]);
    expect(await seen({ status: 'sold' })).toEqual([]);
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

  it('có mọi trạng thái, lọc được, bỏ nhà đã gỡ, các trang không lặp không sót', async () => {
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
    const second = await page({ limit: 3, page: 2 });
    expect(first.meta).toMatchObject({
      page: 1,
      total: 4,
      statusCounts: { active: 1, pending: 1, sold: 2 },
    });
    // Đang ở trang cuối mà mục cuối vừa bị gỡ: trả trang cuối còn lại.
    expect(await page({ limit: 3, page: 9 })).toEqual(second);
    expect((await page({ status: 'sold' })).meta).toMatchObject({
      total: 2,
      statusCounts: { active: 1, sold: 2 },
    });
    const ids = [...first.data, ...second.data].map((row: { id: string }) => row.id);
    expect(new Set(ids).size).toBe(4);
  });

  it('tìm theo địa chỉ, thành phố, bang, ZIP; lọc người phụ trách; sắp xếp', async () => {
    const { a, home, agentA, colleagueA, managerA, managerB } = await twoBrokerages();
    await prisma.listing.update({
      where: { id: home.id },
      data: { addressLine: '9 Mueller Loop', city: 'Austin', state: 'TX', postalCode: '78723' },
    });
    const other = await createListing(app, {
      brokerageId: a.id,
      postalCode: '95113',
      priceUsd: 99_000_000,
    });
    const buyer = await createUser(app);
    await prisma.savedHome.create({ data: { userId: buyer.id, listingId: home.id } });
    const ids = async (query: object, { auth } = managerA) =>
      (await http().get(`${URL}/managed`).query(query).set(auth).expect(200)).body.data.map(
        ({ id }: { id: string }) => id,
      );
    for (const text of ['mueller', 'austin, tx', '787', 'loop 9']) {
      expect(await ids({ text })).toEqual([home.id]);
    }
    expect(await ids({ text: 'austin 95113' })).toEqual([]);
    expect(await ids({ agentId: agentA.id })).toEqual([home.id]);
    expect(await ids({ agentId: 'none' })).toEqual([other.id]);
    expect(await ids({ sort: 'priceHigh' })).toEqual([other.id, home.id]);
    expect(await ids({ sort: 'priceLow' })).toEqual([home.id, other.id]);
    expect(await ids({ sort: 'saves' })).toEqual([home.id, other.id]);
    // Bộ lọc chỉ thu hẹp phạm vi: công ty B vẫn không thấy gì, kể cả số lượng.
    for (const query of [{ text: 'mueller' }, { agentId: agentA.id }, { agentId: 'none' }]) {
      const { body } = await http()
        .get(`${URL}/managed`)
        .query(query)
        .set(managerB.auth)
        .expect(200);
      expect(body).toMatchObject({ data: [], meta: { total: 0, statusCounts: { active: 0 } } });
    }
    expect(await ids({ text: 'mueller' }, colleagueA)).toEqual([home.id]);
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

describe('khôi phục nhà đã gỡ', () => {
  const restore = (id: string, user: Awaited<ReturnType<typeof createUser>>) =>
    http().post(`${URL}/${id}/restore`).set(user.auth);
  const removedList = (user: Awaited<ReturnType<typeof createUser>>, query: object = {}) =>
    http()
      .get(`${URL}/managed`)
      .query({ status: 'removed', ...query })
      .set(user.auth)
      .expect(200);

  it('về trạng thái ngừng bán, có lịch sử và AuditLog; nhà chưa gỡ thì 404', async () => {
    const { home, agentA, a } = await twoBrokerages();
    await restore(home.id, agentA).expect(404);
    await http().delete(`${URL}/${home.id}`).set(agentA.auth).expect(204);
    const { body } = await removedList(agentA, { text: 'main' });
    expect(body.data).toMatchObject([
      { id: home.id, canEdit: true, removedAt: expect.any(String) },
    ]);
    expect(body.meta).toMatchObject({ total: 1, statusCounts: { active: 0, removed: 1 } });

    await restore(home.id, agentA).expect(204);
    expect(await stored(home.id)).toMatchObject({ deletedAt: null, status: 'off_market' });
    expect((await removedList(agentA)).body.data).toEqual([]);
    const search = await http().get(URL).expect(200);
    expect(search.body.data).toEqual([]);
    expect(webCache.refresh).toHaveBeenLastCalledWith(['listings']);
    expect(await prisma.auditLog.findMany({ where: { action: 'listing.restore' } })).toMatchObject([
      { actorId: agentA.id, brokerageId: a.id, entityId: home.id },
    ]);
    expect(await prisma.listingPriceEvent.count({ where: { status: 'off_market' } })).toBe(1);
  });

  it('chỉ người gỡ được mới khôi phục được; công ty B không thấy nhà đã gỡ của A', async () => {
    const all = await twoBrokerages();
    const { home, agentB, managerB, colleagueA, managerA, admin } = all;
    const remove = () =>
      prisma.listing.update({ where: { id: home.id }, data: { deletedAt: new Date() } });
    await remove();
    await http().post(`${URL}/${home.id}/restore`).expect(401);
    await restore(home.id, await createUser(app)).expect(403);
    for (const user of [agentB, managerB]) {
      await restore(home.id, user).expect(403);
      const { body } = await removedList(user);
      expect(body).toMatchObject({ data: [], meta: { total: 0, statusCounts: { removed: 0 } } });
    }
    await restore(home.id, colleagueA).expect(403);
    expect((await removedList(colleagueA)).body.data).toMatchObject([{ canEdit: false }]);
    expect((await stored(home.id)).deletedAt).not.toBeNull();
    await restore(home.id, managerA).expect(204);
    await remove();
    await restore(home.id, admin).expect(204);
  });
});
