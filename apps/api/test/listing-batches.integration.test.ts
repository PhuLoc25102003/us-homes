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
  geocoding.locate.mockReset().mockResolvedValue({ latitude: 30.27, longitude: -97.74 });
  webCache.refresh.mockReset().mockResolvedValue(undefined);
  await resetDatabase(prisma);
});
afterAll(() => app.close());

const URL = '/api/v1/listings';
const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

async function team() {
  const { id: brokerageId } = await createBrokerage(app);
  const other = await createBrokerage(app);
  const agent = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann Lee' });
  const homes = [
    await createListing(app, { agentId: agent.id, brokerageId }),
    await createListing(app, { agentId: agent.id, brokerageId }),
  ];
  return {
    brokerageId,
    agent,
    colleague: await createUser(app, { role: 'AGENT', brokerageId }),
    manager: await createUser(app, { role: 'BROKER_ADMIN', brokerageId }),
    outsider: await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id }),
    homes,
    ids: homes.map(({ id }) => id),
  };
}

const statuses = async () =>
  (await prisma.listing.findMany({ select: { status: true } })).map(({ status }) => status);

describe('POST /listings/bulk', () => {
  it('khách nhận 401, người mua nhận 403, danh sách sai trả 400', async () => {
    const { ids, agent } = await team();
    const buyer = await createUser(app);
    const body = { action: 'remove', ids };
    await http().post(`${URL}/bulk`).send(body).expect(401);
    await http().post(`${URL}/bulk`).set(buyer.auth).send(body).expect(403);
    for (const wrong of [[], [ids[0], ids[0]], Array.from({ length: 51 }, (_, n) => `home-${n}`)]) {
      const bad = { action: 'remove', ids: wrong };
      await http().post(`${URL}/bulk`).set(agent.auth).send(bad).expect(400);
    }
  });

  it('đổi trạng thái nhiều nhà: có lịch sử giá, nhật ký, làm mới trang công khai một lần', async () => {
    const { ids, agent } = await team();
    await http()
      .post(`${URL}/bulk`)
      .set(agent.auth)
      .send({ action: 'status', ids, status: 'sold' })
      .expect(204);
    expect(await statuses()).toEqual(['sold', 'sold']);
    expect(await prisma.listingPriceEvent.count({ where: { status: 'sold' } })).toBe(2);
    expect(await prisma.auditLog.count({ where: { action: 'listing.update' } })).toBe(2);
    expect(webCache.refresh).toHaveBeenCalledTimes(1);
  });

  it('lẫn một nhà của người khác thì không nhà nào đổi; công ty B không đụng được nhà của A', async () => {
    const { ids, agent, colleague, outsider, brokerageId } = await team();
    const { id } = await createListing(app, { agentId: colleague.id, brokerageId });
    const body = { action: 'status', ids: [...ids, id], status: 'sold' };
    await http().post(`${URL}/bulk`).set(agent.auth).send(body).expect(403);
    await http().post(`${URL}/bulk`).set(outsider.auth).send(body).expect(403);
    await http()
      .post(`${URL}/bulk`)
      .set(agent.auth)
      .send({ ...body, ids: [...ids, 'khong-co'] })
      .expect(404);
    expect(new Set(await statuses())).toEqual(new Set(['active']));
  });

  it('nhà từ MLS không sửa được', async () => {
    const { manager, brokerageId } = await team();
    const { id } = await createListing(app, { brokerageId, source: 'mls', externalId: '1' });
    const body = { action: 'remove', ids: [id] };
    await http().post(`${URL}/bulk`).set(manager.auth).send(body).expect(403);
  });

  it('quản lý đổi người phụ trách; agent không chuyển được, người công ty khác không nhận được', async () => {
    const { ids, agent, colleague, manager, outsider } = await team();
    const to = (agentId: string) => ({ action: 'agent', ids, agentId });
    const bulk = () => http().post(`${URL}/bulk`);
    await bulk().set(agent.auth).send(to(colleague.id)).expect(403);
    await bulk().set(manager.auth).send(to(outsider.id)).expect(422);
    await bulk().set(manager.auth).send(to(colleague.id)).expect(204);
    expect(await prisma.listing.count({ where: { agentId: colleague.id } })).toBe(2);
  });

  it('gỡ là xoá mềm', async () => {
    const { ids, manager } = await team();
    await http().post(`${URL}/bulk`).set(manager.auth).send({ action: 'remove', ids }).expect(204);
    expect(await prisma.listing.count({ where: { deletedAt: { not: null } } })).toBe(2);
  });
});

describe('GET /listings/managed?needs=', () => {
  it('thiếu ảnh, thiếu thông tin, lâu không ai hỏi; bỏ nhà đã bán', async () => {
    const { agent, brokerageId } = await team();
    await prisma.listing.deleteMany();
    const home = (data: Parameters<typeof createListing>[1]) =>
      createListing(app, {
        agentId: agent.id,
        brokerageId,
        description: 'Bright',
        sqft: 900,
        yearBuilt: 1990,
        photos: { create: { url: '/a.jpg', position: 0 } },
        ...data,
      } as Parameters<typeof createListing>[1]);
    const noPhoto = await home({ photos: undefined });
    const noYear = await home({ yearBuilt: null });
    const noText = await home({ description: '' });
    await home({ type: 'land', sqft: null, yearBuilt: null });
    const quiet = await home({ listedAt: daysAgo(31) });
    const asked = await home({ listedAt: daysAgo(31) });
    await prisma.lead.create({ data: { listingId: asked.id, name: 'A', brokerageId } });
    const stale = await home({ listedAt: daysAgo(90) });
    await prisma.lead.create({
      data: { listingId: stale.id, name: 'A', brokerageId, createdAt: daysAgo(31) },
    });
    await home({ status: 'sold', photos: undefined, description: '', listedAt: daysAgo(90) });

    const found = async (needs: string) => {
      const { body } = await http()
        .get(`${URL}/managed?needs=${needs}`)
        .set(agent.auth)
        .expect(200);
      return body.data.map(({ id }: { id: string }) => id).sort();
    };
    expect(await found('photos')).toEqual([noPhoto.id]);
    expect(await found('details')).toEqual([noYear.id, noText.id].sort());
    expect(await found('quiet')).toEqual([quiet.id, stale.id].sort());
    await http().get(`${URL}/managed?needs=money`).set(agent.auth).expect(400);
  });
});

const HEADER = 'Address,City,State,ZIP,Price,Type,Bedrooms,Bathrooms';
const csvOf = (...rows: string[]) => [HEADER, ...rows].join('\r\n');
const row = (address: string) => `${address},Austin,TX,78701,"$450,000",Single family,3,2.5`;

describe('CSV', () => {
  const send = (user: { auth: Record<string, string> }, body: object) =>
    http().post(`${URL}/import`).set(user.auth).send(body);

  it('khách nhận 401, người mua nhận 403', async () => {
    const buyer = await createUser(app);
    await http().get(`${URL}/export`).expect(401);
    await http().get(`${URL}/export`).set(buyer.auth).expect(403);
    await http().post(`${URL}/import`).send({ csv: HEADER }).expect(401);
    await send(buyer, { csv: HEADER }).expect(403);
  });

  it('kiểm tra trước không thêm gì; thêm xong thì nhà đứng tên người gửi, đưa lại không sinh nhà trùng', async () => {
    const { agent, brokerageId } = await team();
    await prisma.listing.deleteMany();
    const csv = csvOf(
      row('1 Oak St'),
      '',
      row('2 Oak St'),
      '3 Oak St,Austin,Texas,78701,free,Castle,3,2',
    );
    const check = await send(agent, { csv }).expect(200);
    expect(check.body.data).toEqual({
      total: 3,
      created: 0,
      skipped: [{ row: 5, address: '3 Oak St, Austin', problems: ['state', 'priceUsd', 'type'] }],
      next: null,
    });
    expect(await prisma.listing.count()).toBe(0);

    const added = await send(agent, { csv, start: 0 }).expect(200);
    expect(added.body.data).toMatchObject({ created: 2, next: null });
    expect(await prisma.listing.findFirst({ where: { addressLine: '1 Oak St' } })).toMatchObject({
      agentId: agent.id,
      brokerageId,
      priceUsd: 450_000,
      type: 'single_family',
      status: 'active',
      baths: 2.5,
      latitude: 30.27,
    });
    expect(await prisma.auditLog.count({ where: { action: 'listing.create' } })).toBe(2);
    expect(webCache.refresh).toHaveBeenCalledTimes(1);

    const again = await send(agent, { csv, start: 0 }).expect(200);
    expect(again.body.data.created).toBe(0);
    expect(
      again.body.data.skipped.map(({ problems }: { problems: string[] }) => problems[0]),
    ).toEqual(['duplicate', 'duplicate', 'state']);
  });

  it('thêm theo nhóm 10 nhà, nhà không tìm ra trên bản đồ thì báo dòng đó', async () => {
    const { agent } = await team();
    await prisma.listing.deleteMany();
    geocoding.locate.mockImplementation(({ addressLine }: { addressLine: string }) =>
      Promise.resolve(addressLine === '12 Elm St' ? null : { latitude: 30, longitude: -97 }),
    );
    const csv = csvOf(...Array.from({ length: 12 }, (_, index) => row(`${index + 1} Elm St`)));
    const first = await send(agent, { csv, start: 0 }).expect(200);
    expect(first.body.data).toMatchObject({ total: 12, created: 10, skipped: [], next: 10 });
    const last = await send(agent, { csv, start: 10 }).expect(200);
    expect(last.body.data).toMatchObject({
      created: 1,
      skipped: [{ row: 13, problems: ['location'] }],
      next: null,
    });
  });

  it('file ngăn cột bằng dấu chấm phẩy: dấu phẩy trong mô tả không làm lệch cột', async () => {
    const { agent } = await team();
    await prisma.listing.deleteMany();
    const csv = [
      'Address;City;State;ZIP;Price;Type;Bedrooms;Bathrooms;Description;Year built',
      '1 Oak St;Austin;TX;78701;450000;Condo;3;2;Bright, quiet, near parks;1990',
    ].join('\r\n');
    const { body } = await send(agent, { csv, start: 0 }).expect(200);
    expect(body.data).toMatchObject({ created: 1, skipped: [] });
    expect(await prisma.listing.findFirst()).toMatchObject({
      description: 'Bright, quiet, near parks',
      yearBuilt: 1990,
    });
  });

  it('nhà trùng của công ty khác không bị lộ', async () => {
    const { agent, outsider } = await team();
    await send(agent, { csv: csvOf(row('1 Oak St')), start: 0 }).expect(200);
    const { body } = await send(outsider, { csv: csvOf(row('1 Oak St')) }).expect(200);
    expect(body.data.skipped).toEqual([]);
  });

  it('file không đọc được, thiếu cột, trống hoặc quá 500 nhà trả 400', async () => {
    const { agent } = await team();
    const many = csvOf(...Array.from({ length: 501 }, (_, index) => row(`${index} Elm St`)));
    for (const csv of ['a"b"c,"', 'Address,City\n1 Oak St,Austin', HEADER, many]) {
      const { body } = await send(agent, { csv }).expect(400);
      expect(body.error.code).toBe('CSV_INVALID');
    }
  });

  it('agent không thêm hộ người khác; quản lý chọn được người, ADMIN phải chọn', async () => {
    const { agent, colleague, manager } = await team();
    const admin = await createUser(app, { role: 'ADMIN' });
    const csv = csvOf(row('9 Oak St'));
    await send(agent, { csv, agentId: colleague.id }).expect(403);
    await send(admin, { csv }).expect(422);
    await send(manager, { csv, agentId: colleague.id, start: 0 }).expect(200);
    expect(await prisma.listing.count({ where: { agentId: colleague.id } })).toBe(1);
  });

  it('file tải về theo bộ lọc, chặn công thức, và đưa lên lại được nguyên vẹn', async () => {
    const { agent, outsider } = await team();
    await prisma.listing.deleteMany();
    const { brokerageId } = agent;
    const kept = {
      type: 'multi_family' as const,
      status: 'off_market' as const,
      priceUsd: 812_000,
      sqft: 1400,
      yearBuilt: 1962,
      hoaMonthlyUsd: 90,
      addressLine: '7 Pine St, Unit 2',
      city: 'Newark',
      state: 'NJ',
      postalCode: '07102',
      description: '=HYPERLINK("x")\nCorner lot; "quiet"',
      latitude: 40.73,
      longitude: -74.17,
    };
    await createListing(app, { ...kept, agentId: agent.id, brokerageId });
    await createListing(app, { agentId: agent.id, brokerageId });

    const { text } = await http()
      .get(`${URL}/export?status=off_market`)
      .set(agent.auth)
      .expect('content-type', /text\/csv/)
      .expect('cache-control', 'no-store')
      .expect(200);
    expect(text).toContain('Ann Lee');
    expect(text).toContain("'=HYPERLINK");
    expect(text).not.toContain('Main St');
    const theirs = await http().get(`${URL}/export`).set(outsider.auth).expect(200);
    expect(theirs.text).not.toContain('Pine St');

    const excel = await http()
      .get(`${URL}/export?status=off_market&format=xlsx`)
      .set(agent.auth)
      .responseType('blob')
      .expect('content-type', /spreadsheetml/)
      .expect('content-disposition', /homes\.xlsx/)
      .expect('cache-control', 'no-store')
      .expect(200);
    // File .xlsx là file nén, luôn bắt đầu bằng `PK`.
    expect((excel.body as Buffer).subarray(0, 2).toString()).toBe('PK');

    // Excel bỏ số 0 ở đầu ZIP.
    const { body } = await send(outsider, { csv: text.replace('07102', '7102'), start: 0 });
    expect(body.data).toMatchObject({ created: 1, skipped: [] });
    expect(await prisma.listing.findFirst({ where: { agentId: outsider.id } })).toMatchObject(kept);
    expect(geocoding.locate).not.toHaveBeenCalled();
  });
});
