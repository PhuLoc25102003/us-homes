import { estimateHomeCost } from '@homes/shared';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const NEW_LISTING = {
  type: 'condo',
  priceUsd: 700_000,
  beds: 2,
  baths: 2,
  addressLine: '5 Market St',
  city: 'San Jose',
  state: 'ca',
  postalCode: '95113',
  latitude: 37.33,
  longitude: -121.89,
};

describe('quyền ghi listing', () => {
  it('khách nhận 401, người mua nhận 403', async () => {
    const buyer = await createUser(app, { role: 'BUYER' });
    await http().post('/api/v1/listings').send(NEW_LISTING).expect(401);
    await http().post('/api/v1/listings').set(buyer.auth).send(NEW_LISTING).expect(403);
  });

  it('agent B không sửa, không xoá được listing của agent A', async () => {
    const a = await createUser(app, { role: 'AGENT' });
    const b = await createUser(app, { role: 'AGENT' });
    const listing = await createListing(app, { agentId: a.id });
    const url = `/api/v1/listings/${listing.id}`;

    await http().patch(url).set(b.auth).send({ priceUsd: 1 }).expect(403);
    await http().delete(url).set(b.auth).expect(403);

    const after = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
    expect(after).toMatchObject({ priceUsd: 500_000, deletedAt: null });
  });

  it('agent không đứng tên hộ người khác được, công ty luôn lấy từ phiên', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const other = await createUser(app, { role: 'AGENT' });
    const create = (extra: object) =>
      http()
        .post('/api/v1/listings')
        .set(agent.auth)
        .send({ ...NEW_LISTING, ...extra });
    await create({ agentId: other.id }).expect(403);
    expect(await prisma.listing.count()).toBe(0);
    const { body } = await create({ brokerageId: 'other-brokerage' }).expect(201);

    const created = await prisma.listing.findUniqueOrThrow({ where: { id: body.data.id } });
    expect(created).toMatchObject({ agentId: agent.id, brokerageId: null, state: 'CA' });
  });

  it('body sai trả 400 kèm trường bị lỗi', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const { body } = await http()
      .post('/api/v1/listings')
      .set(agent.auth)
      .send({ ...NEW_LISTING, priceUsd: -1 })
      .expect(400);
    expect(body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ path: 'priceUsd' })],
      requestId: expect.any(String),
    });
  });

  it('xoá là xoá mềm, ẩn khỏi trang công khai và ghi AuditLog', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const listing = await createListing(app, { agentId: agent.id });
    const url = `/api/v1/listings/${listing.id}`;

    await http().delete(url).set(agent.auth).expect(204);

    await http().get(url).expect(404);
    const { body } = await http().get('/api/v1/listings').expect(200);
    expect(body.data).toEqual([]);
    const logs = await prisma.auditLog.findMany();
    expect(logs).toEqual([
      expect.objectContaining({
        action: 'listing.delete',
        actorId: agent.id,
        entityId: listing.id,
      }),
    ]);
  });
});

describe('tìm kiếm công khai', () => {
  it('cursor đi hết danh sách, không lặp, không sót, kể cả khi trùng giá', async () => {
    const prices = [300_000, 300_000, 300_000, 400_000, 500_000];
    for (const priceUsd of prices) await createListing(app, { priceUsd });

    const seen: { id: string; priceUsd: number }[] = [];
    let cursor: string | null = null;
    do {
      const { body }: request.Response = await http()
        .get('/api/v1/listings')
        .query({ sort: 'price_asc', limit: 2, ...(cursor ? { cursor } : {}) })
        .expect(200);
      seen.push(...body.data);
      cursor = body.meta.nextCursor;
    } while (cursor);

    expect(seen.map((home) => home.priceUsd)).toEqual(prices);
    expect(new Set(seen.map((home) => home.id)).size).toBe(prices.length);
  });

  it('limit trên 50 trả 400', async () => {
    await http().get('/api/v1/listings').query({ limit: 51 }).expect(400);
  });

  it('khung bản đồ chỉ trả nhà nằm trong khung', async () => {
    const inside = await createListing(app);
    await createListing(app, { city: 'Austin', state: 'TX', latitude: 30.26, longitude: -97.77 });
    const { body } = await http()
      .get('/api/v1/listings/map')
      .query({ bbox: '-122.5,37,-121.5,38' })
      .expect(200);
    expect(body.data.map((home: { id: string }) => home.id)).toEqual([inside.id]);
  });

  it('khung có hơn 1.000 nhà vẫn ra đủ nhà khớp bộ lọc, nhà mới trước', async () => {
    const { count } = await prisma.listing.createMany({
      data: Array.from({ length: 1001 }, () => ({
        ...NEW_LISTING,
        type: 'condo' as const,
        state: 'CA',
        listedAt: new Date('2026-01-01'),
      })),
    });
    const match = await createListing(app, { beds: 9 });
    const outside = { city: 'Austin', state: 'TX', latitude: 30.26, longitude: -97.77 };
    await createListing(app, { ...outside, beds: 9 });
    const bbox = '-122.5,37,-121.5,38';
    const map = async (query: object) =>
      (
        await http()
          .get('/api/v1/listings/map')
          .query({ bbox, ...query })
          .expect(200)
      ).body.data;
    expect(await map({ beds: 9 })).toEqual([expect.objectContaining({ id: match.id })]);
    expect((await map({ limit: 1 }))[0].id).toBe(match.id);
    const relaxed = await http().get('/api/v1/listings/relax').query({ bbox, beds: 10 });
    expect(relaxed.body.data).toContainEqual({ filter: 'beds', count: count + 1 });
    const total = async (query: object) =>
      (await http().get('/api/v1/listings/count').query(query).expect(200)).body.data.count;
    expect(await total({ bbox })).toBe(count + 1);
    expect(await total({ beds: 9 })).toBe(2);
    expect(await total({ bbox, beds: 9 })).toBe(1);
  });
});

describe('dữ liệu trang chủ', () => {
  const photo = (url: string, light?: 'day' | 'night', position = 0) => ({ url, light, position });

  it('nhà đầu trang là nhà mới nhất có đủ ảnh ngày và đêm', async () => {
    await createListing(app, { photos: { create: [photo('/new.jpg')] } });
    await createListing(app, {
      listedAt: new Date('2026-01-02'),
      photos: { create: [photo('/only-night.jpg', 'night')] },
    });
    const pair = await createListing(app, {
      listedAt: new Date('2026-01-01'),
      photos: { create: [photo('/night.jpg', 'night'), photo('/day.jpg', 'day', 1)] },
    });
    const { body } = await http().get('/api/v1/listings/featured').expect(200);
    expect(body.data).toMatchObject({
      home: { id: pair.id, coverPhotoUrl: '/night.jpg' },
      photos: { day: '/day.jpg', night: '/night.jpg' },
    });
  });

  it('chưa có cặp ảnh thì lấy nhà mới nhất có ảnh, không có nhà bán thì trả null', async () => {
    const empty = await http().get('/api/v1/listings/featured').expect(200);
    expect(empty.body.data).toBeNull();

    await createListing(app, { status: 'sold', photos: { create: [photo('/sold.jpg')] } });
    await createListing(app);
    const home = await createListing(app, { photos: { create: [photo('/home.jpg')] } });
    const { body } = await http().get('/api/v1/listings/featured').expect(200);
    expect(body.data).toMatchObject({ home: { id: home.id }, photos: null });
  });

  it('khu vực chỉ tính nhà đang bán, nhiều nhà xếp trước, kèm giá thấp nhất và ảnh mới nhất', async () => {
    const austin = { city: 'Austin', state: 'TX' };
    await createListing(app, {
      ...austin,
      priceUsd: 400_000,
      listedAt: new Date('2026-01-01'),
      photos: { create: [photo('/old.jpg')] },
    });
    await createListing(app, {
      ...austin,
      priceUsd: 600_000,
      listedAt: new Date('2026-01-02'),
      photos: { create: [photo('/second.jpg', undefined, 1), photo('/cover.jpg')] },
    });
    await createListing(app, { ...austin, priceUsd: 1, status: 'sold' });
    await createListing(app, { ...austin, priceUsd: 1, deletedAt: new Date() });
    await createListing(app, { priceUsd: 500_000 });

    const { body } = await http().get('/api/v1/listings/areas').expect(200);
    expect(body).toEqual({
      data: [
        { ...austin, count: 2, minPriceUsd: 400_000, photoUrl: '/cover.jpg' },
        { city: 'San Jose', state: 'CA', count: 1, minPriceUsd: 500_000, photoUrl: null },
      ],
      meta: { totalHomes: 3, totalAreas: 2 },
    });
    const cities = await http().get('/api/v1/listings/cities').expect(200);
    expect(cities.body.data).toEqual(body.data);
  });

  it('danh sách thành phố không bị cắt ở 6 như trang chủ', async () => {
    const names = ['Ada', 'Boise', 'Caldwell', 'Driggs', 'Eagle', 'Filer', 'Gooding'];
    for (const city of names) await createListing(app, { city, state: 'ID', priceUsd: 300_000 });
    await createListing(app, { city: 'Hailey', state: 'ID', status: 'sold' });

    const areas = await http().get('/api/v1/listings/areas').expect(200);
    expect(areas.body.data).toHaveLength(6);
    expect(areas.body.meta.totalAreas).toBe(7);
    const cities = await http().get('/api/v1/listings/cities').expect(200);
    expect(cities.body.data).toEqual(
      names.map((city) => ({ city, state: 'ID', count: 1, minPriceUsd: 300_000, photoUrl: null })),
    );
  });
});

describe('GET /listings/areas/:state/:city', () => {
  const name = async (path: string) =>
    (await http().get(`/api/v1/listings/areas/${path}`).expect(200)).body.data as unknown;

  it('trả tên thật, chọn cách viết dùng nhiều nhất', async () => {
    await createListing(app, { city: 'St Louis', state: 'MO' });
    await createListing(app, { city: 'St. Louis', state: 'MO' });
    await createListing(app, { city: 'St. Louis', state: 'MO', status: 'sold' });
    await createListing(app, { city: 'McAllen', state: 'TX' });
    expect(await name('mo/st-louis')).toEqual({
      city: 'St. Louis',
      state: 'MO',
      zips: [{ zip: '95112', count: 2 }],
    });
    expect(await name('TX/mcallen')).toMatchObject({ city: 'McAllen', state: 'TX' });
    expect(await name('ca/mcallen')).toBeNull();
  });

  it('ZIP nhiều nhà xếp trước, chỉ tính nhà đang bán ở đúng thành phố', async () => {
    await createListing(app, { postalCode: '95113' });
    await createListing(app, { postalCode: '95125' });
    await createListing(app, { postalCode: '95125' });
    await createListing(app, { postalCode: '95118', status: 'sold' });
    await createListing(app, { city: 'Campbell', postalCode: '95008' });
    expect(await name('ca/san-jose')).toMatchObject({
      zips: [
        { zip: '95125', count: 2 },
        { zip: '95113', count: 1 },
      ],
    });
  });

  it('bang sai dạng trả 400', () => http().get('/api/v1/listings/areas/texas/austin').expect(400));
});

describe('GET /listings/sitemap', () => {
  it('chỉ có nhà được lập chỉ mục, lô vượt quá thì rỗng', async () => {
    const active = await createListing(app);
    const pending = await createListing(app, { status: 'pending' });
    await createListing(app, { status: 'sold' });
    await createListing(app, { status: 'off_market' });
    await createListing(app, { deletedAt: new Date() });

    const { body } = await http().get('/api/v1/listings/sitemap').expect(200);
    expect(body.meta).toEqual({ pages: 1 });
    expect(body.data.map((home: { id: string }) => home.id).sort()).toEqual(
      [active.id, pending.id].sort(),
    );
    const next = await http().get('/api/v1/listings/sitemap?page=1').expect(200);
    expect(next.body).toEqual({ data: [], meta: { pages: 1 } });
    await http().get('/api/v1/listings/sitemap?page=-1').expect(400);
  });

  it('khu vực đủ 3 nhà đang bán, gộp các cách viết cùng một URL', async () => {
    const mo = { state: 'MO', postalCode: '63101' };
    await createListing(app, { ...mo, city: 'St Louis' });
    await createListing(app, { ...mo, city: 'St. Louis' });
    await createListing(app, { ...mo, city: 'St. Louis', postalCode: '63102' });
    await createListing(app);
    await createListing(app);
    await createListing(app, { status: 'sold' });
    const { body } = await http().get('/api/v1/listings/sitemap/areas').expect(200);
    expect(body.data).toEqual([{ state: 'MO', city: 'St Louis', zip: null }]);

    await createListing(app);
    const more = await http().get('/api/v1/listings/sitemap/areas').expect(200);
    expect(more.body.data).toContainEqual({ state: 'CA', city: 'San Jose', zip: null });
    expect(more.body.data).toContainEqual({ state: 'CA', city: 'San Jose', zip: '95112' });
  });
});

describe('GET /listings/:id/similar', () => {
  it('cùng thành phố, cùng loại trước rồi giá gần nhất, chỉ nhà đang bán', async () => {
    const base = await createListing(app, { priceUsd: 500_000 });
    const far = await createListing(app, { priceUsd: 900_000 });
    const near = await createListing(app, { priceUsd: 480_000 });
    const house = await createListing(app, { priceUsd: 500_000, type: 'single_family' });
    await createListing(app, { priceUsd: 510_000, type: 'land' });
    await createListing(app, { priceUsd: 500_000, status: 'sold' });
    await createListing(app, { priceUsd: 500_000, deletedAt: new Date() });
    await createListing(app, { priceUsd: 500_000, city: 'Austin', state: 'TX' });
    const { body } = await http().get(`/api/v1/listings/${base.id}/similar`).expect(200);
    expect((body.data as { id: string }[]).map(({ id }) => id)).toEqual([
      near.id,
      far.id,
      house.id,
    ]);
  });

  it('nhà không có hoặc đã gỡ trả 404', async () => {
    const gone = await createListing(app, { deletedAt: new Date() });
    await http().get(`/api/v1/listings/${gone.id}/similar`).expect(404);
  });
});

describe('lọc theo diện tích, năm xây, HOA, từ khoá', () => {
  const found = async (query: Record<string, string | number>, path = '') => {
    const { body } = await http().get(`/api/v1/listings${path}`).query(query).expect(200);
    return (body.data as { addressLine: string }[]).map((home) => home.addressLine).sort();
  };
  const homes = () =>
    Promise.all([
      createListing(app, { addressLine: 'A', sqft: 900, yearBuilt: 1980, hoaMonthlyUsd: 300 }),
      createListing(app, { addressLine: 'B', sqft: 1500, yearBuilt: 2005, hoaMonthlyUsd: 0 }),
      createListing(app, { addressLine: 'C' }),
    ]);

  it('thiếu diện tích hay năm xây thì bị loại, thiếu HOA thì được giữ', async () => {
    await homes();
    expect(await found({ minSqft: 900 })).toEqual(['A', 'B']);
    expect(await found({ minYear: 1981 })).toEqual(['B']);
    expect(await found({ maxHoa: 0 })).toEqual(['B', 'C']);
    expect(await found({ maxHoa: 300, minSqft: 1000 })).toEqual(['B']);
    expect(await found({ maxHoa: 0, bbox: '-122,37,-121,38' }, '/map')).toEqual(['B', 'C']);
  });

  it('lọc theo tiền mỗi tháng khớp từng đô với công thức của trang nhà', async () => {
    const facts = [
      { type: 'condo', priceUsd: 400_000, hoaMonthlyUsd: 500, propertyTaxYearlyUsd: null },
      { type: 'single_family', priceUsd: 450_000, hoaMonthlyUsd: null, propertyTaxYearlyUsd: 0 },
      { type: 'townhouse', priceUsd: 250_000, hoaMonthlyUsd: 40, propertyTaxYearlyUsd: 6000 },
      { type: 'land', priceUsd: 91_000, hoaMonthlyUsd: null, propertyTaxYearlyUsd: null },
    ] as const;
    await Promise.all(
      facts.map((home, index) => createListing(app, { ...home, addressLine: String(index) })),
    );
    for (const downUsd of [undefined, 0, 50_000, 80_000, 300_000]) {
      for (const [index, home] of facts.entries()) {
        const monthly = Math.round(estimateHomeCost(home, { downUsd }).monthlyUsd);
        const query: Record<string, number> = downUsd === undefined ? {} : { downUsd };
        expect(await found({ ...query, maxMonthly: monthly })).toContain(String(index));
        expect(await found({ ...query, maxMonthly: monthly - 1 })).not.toContain(String(index));
      }
    }
    expect(await found({ maxMonthly: 1000, bbox: '-122,37,-121,38' }, '/map')).toEqual(['3']);
    expect(await found({ downUsd: 0 })).toHaveLength(facts.length);
    // Gấp năm lần số này vượt cột `Int`.
    expect(await found({ maxMonthly: 2000, downUsd: 1_000_000_000 })).toHaveLength(facts.length);
    await http().get('/api/v1/listings').query({ maxMonthly: 0 }).expect(400);
  });

  it('HOA vẫn đúng khi sang trang sau', async () => {
    await homes();
    const query = { maxHoa: 0, limit: 1, sort: 'price_asc' };
    const first = await http().get('/api/v1/listings').query(query).expect(200);
    const cursor = first.body.meta.nextCursor as string;
    const second = await found({ ...query, cursor });
    expect([first.body.data[0].addressLine, ...second].sort()).toEqual(['B', 'C']);
  });

  it('từ khoá không phân biệt hoa thường, ký tự đại diện là chữ thường', async () => {
    await createListing(app, { addressLine: 'A', description: 'Heated POOL, 100% solar' });
    await createListing(app, { addressLine: 'B', description: 'Unit pool_house, 1000 solar' });
    await createListing(app, { addressLine: 'C', description: 'C:\\docs' });
    expect(await found({ keyword: 'Pool' })).toEqual(['A', 'B']);
    expect(await found({ keyword: '100% s' })).toEqual(['A']);
    expect(await found({ keyword: 'l_h' })).toEqual(['B']);
    expect(await found({ keyword: ':\\d' })).toEqual(['C']);
    expect(await found({ keyword: '%%' })).toEqual([]);
    for (const keyword of ['a', 'a'.repeat(51), 'a\0b']) {
      await http().get('/api/v1/listings').query({ keyword }).expect(400);
    }
  });

  it('gợi ý bỏ điều kiện nào thì có nhà, nhiều nhà trước', async () => {
    await homes();
    await createListing(app, { city: 'Austin', state: 'TX', sqft: 3000, status: 'sold' });
    const relax = async (query: object) =>
      (await http().get('/api/v1/listings/relax').query(query).expect(200)).body.data;
    expect(await relax({ city: 'San Jose', state: 'CA', minSqft: 5000 })).toEqual([
      { filter: 'sqft', count: 3 },
    ]);
    expect(await relax({ city: 'Austin', minYear: 1980 })).toEqual([{ filter: 'place', count: 2 }]);
    expect(await relax({ bbox: '-98,30,-97,31', maxHoa: 0 })).toEqual([
      { filter: 'place', count: 2 },
    ]);
    expect(await relax({ minSqft: 5000, minYear: 2020 })).toEqual([]);
    expect(await relax({})).toEqual([]);
  });
});

it('một IP chưa đăng nhập gọi quá 300 lần mỗi phút trả 429', async () => {
  const ip = freshIp();
  const call = () => http().get('/api/v1/listings/nope').set(ip);
  for (let sent = 0; sent < 300; sent += 50) {
    const batch = await Promise.all(Array.from({ length: 50 }, call));
    expect(batch.every(({ status }) => status === 404)).toBe(true);
  }
  await call().expect(429);
  await http().get('/api/v1/listings/nope').set(freshIp()).expect(404);
});
