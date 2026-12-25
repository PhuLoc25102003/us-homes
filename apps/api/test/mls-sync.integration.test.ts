import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { MlsSyncService } from '../src/modules/mls/mls-sync.service';
import { SearchEmailsService } from '../src/modules/saved-searches/search-emails.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';
import { fakeHome, startFakeMls } from './support/fake-mls.mjs';

const SOURCE = 'Test MLS';
const NOW = new Date('2026-02-01T00:00:00Z');
const NEXT_DAY = new Date('2026-02-02T00:00:00Z');
const NEXT_RUN = new Date('2026-02-01T00:15:00Z');
const PHOTO = 'https://photos.mls.example/1.jpg';

const refresh = vi.fn(() => Promise.resolve());
const locate = vi.fn<() => Promise<{ latitude: number; longitude: number } | null>>();
const outbox: Mail[] = [];
let app: NestFastifyApplication;
let prisma: PrismaService;
let sync: MlsSyncService;
let mls: Awaited<ReturnType<typeof startFakeMls>>;
let overrides: Record<string, unknown>;

beforeAll(async () => {
  mls = await startFakeMls();
  app = await createTestApp({}, {}, { webCache: { refresh }, geocoding: { locate }, outbox });
  prisma = app.get(PrismaService);
  sync = app.get(MlsSyncService);
  const config = app.get(ConfigService);
  const read = config.get.bind(config) as (...args: unknown[]) => unknown;
  vi.spyOn(config, 'get').mockImplementation((...args: unknown[]) => {
    const key = String(args[0]);
    return key in overrides ? overrides[key] : read(...args);
  });
});
beforeEach(async () => {
  await resetDatabase(prisma);
  refresh.mockClear();
  locate.mockReset().mockResolvedValue(null);
  outbox.length = 0;
  Object.assign(mls.state, { homes: [], pageSize: 100, failures: [], reads: [], nextLink: null });
  overrides = {
    MLS_SOURCE: SOURCE,
    MLS_API_URL: mls.origin,
    MLS_TOKEN_URL: `${mls.origin}/token`,
    MLS_CLIENT_ID: 'id',
    MLS_CLIENT_SECRET: 'secret',
    MLS_PHOTO_HOSTS: ['photos.mls.example'],
    FEATURE_FLAGS: ['mlsImport'],
  };
});
afterAll(async () => {
  await app.close();
  await mls.close();
});

const http = () => request(app.getHttpServer());
const find = (key: string) =>
  prisma.listing.findUnique({
    where: { source_externalId: { source: SOURCE, externalId: key } },
    include: { photos: true, priceEvents: { orderBy: { createdAt: 'asc' } } },
  });
const progress = () => prisma.listingSync.findUnique({ where: { source: SOURCE } });
const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString();

describe('bật và tắt', () => {
  it('chưa có nguồn hoặc chưa bật cờ thì không gọi ra ngoài', async () => {
    overrides.MLS_SOURCE = '';
    expect(await sync.run(NOW)).toBeNull();
    overrides = { ...overrides, MLS_SOURCE: SOURCE, FEATURE_FLAGS: [] };
    expect(await sync.run(NOW)).toBeNull();

    expect(mls.state.reads).toEqual([]);
    expect(await progress()).toBeNull();
  });
});

describe('nhập nhà', () => {
  it('đủ trường, thuộc công ty đứng tên trang, hiện nguồn và môi giới', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    mls.state.homes = [
      fakeHome('A1', {
        UnitNumber: '5',
        Media: [
          { MediaURL: 'https://photos.mls.example/2.jpg', Order: 2 },
          { MediaURL: PHOTO, Order: 1, ShortDescription: 'Front' },
          { MediaURL: 'https://evil.example/x.jpg', Order: 0 },
          { MediaURL: 'https://photos.mls.example/v.mp4', Order: 3, MediaCategory: 'Video' },
        ],
      }),
    ];

    expect(await sync.run(NOW)).toBe(1);

    const home = await find('A1');
    expect(home).toMatchObject({
      brokerageId,
      agentId: null,
      status: 'active',
      type: 'single_family',
      priceUsd: 500_000,
      baths: 2.5,
      hoaMonthlyUsd: 50,
      addressLine: '100 A1 St Unit 5',
      listedAt: new Date('2025-12-01T00:00:00Z'),
    });
    expect(home?.photos.sort((a, b) => a.position - b.position).map(({ url }) => url)).toEqual([
      PHOTO,
      'https://photos.mls.example/2.jpg',
    ]);
    expect(home?.priceEvents).toHaveLength(1);
    const { body } = await http().get(`/api/v1/listings/${home?.id}`).expect(200);
    expect(body.data.attribution).toEqual({
      source: SOURCE,
      listingBrokerage: 'Fake Realty',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(refresh).toHaveBeenCalledExactlyOnceWith(['listings']);
  });

  it('lấy cả đặc điểm nhà, giá trị lạ thì bỏ qua', async () => {
    await createBrokerage(app);
    mls.state.homes = [
      fakeHome('D1', {
        Stories: 2,
        GarageSpaces: 2,
        Heating: ['Forced Air', 'Magic'],
        Cooling: 'Central Air,Ceiling Fan(s)',
        Appliances: ['Dishwasher', 'Free-Standing Gas Range'],
        PoolPrivateYN: true,
        SpaYN: false,
        View: ['Mountain(s)'],
        Sewer: ['Public Sewer'],
      }),
      fakeHome('D2', { Stories: 0, GarageSpaces: null, Heating: null, Cooling: 5 }),
    ];
    await sync.run(NOW);

    const { body } = await http()
      .get(`/api/v1/listings/${(await find('D1'))?.id}`)
      .expect(200);
    expect(body.data).toMatchObject({ stories: 2, garageSpaces: 2, rooms: [] });
    expect(body.data.features.toSorted()).toEqual([
      'ceiling_fans',
      'central_air',
      'city_sewer',
      'dishwasher',
      'forced_air',
      'gas_range',
      'mountain_view',
      'pool',
    ]);
    expect(await find('D2')).toMatchObject({ stories: null, garageSpaces: null, features: [] });
  });

  it('chạy lại cùng dữ liệu thì không tạo trùng, không ghi, không làm mới trang', async () => {
    mls.state.homes = [fakeHome('A1'), fakeHome('A2')];
    await sync.run(NOW);
    const before = await find('A1');
    refresh.mockClear();

    expect(await sync.run(NEXT_RUN)).toBe(0);

    expect(await prisma.listing.count()).toBe(2);
    expect((await find('A1'))?.updatedAt).toEqual(before?.updatedAt);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('đổi giá thì giữ id và ghi lịch sử giá', async () => {
    mls.state.homes = [fakeHome('A1')];
    await sync.run(NOW);
    const before = await find('A1');
    mls.state.homes = [fakeHome('A1', { ListPrice: 450_000, ModificationTimestamp: at(5) })];
    await sync.run(NEXT_RUN);

    const after = await find('A1');
    expect(after?.id).toBe(before?.id);
    expect(
      after?.priceEvents.map(({ priceUsd, previousPriceUsd }) => [priceUsd, previousPriceUsd]),
    ).toEqual([
      [500_000, null],
      [450_000, 500_000],
    ]);
  });

  it('một nhà hỏng không làm dừng cả lượt', async () => {
    mls.state.homes = [
      fakeHome('A1', { ListPrice: null }),
      { ListingKey: '' },
      fakeHome('A2', { Latitude: null, Longitude: null }),
      fakeHome('A3'),
    ];
    await sync.run(NOW);

    expect((await prisma.listing.findMany()).map(({ externalId }) => externalId)).toEqual(['A3']);
    expect(await progress()).toMatchObject({ lastError: null, lastRunAt: NOW, lockedBy: null });
  });

  it('thiếu toạ độ thì tìm theo địa chỉ, chỉ một lần khi địa chỉ không đổi', async () => {
    locate.mockResolvedValue({ latitude: 30.1, longitude: -97.1 });
    mls.state.homes = [fakeHome('A1', { Latitude: 0, Longitude: 0 })];
    await sync.run(NOW);
    mls.state.homes = [
      fakeHome('A1', { Latitude: 0, Longitude: 0, ListPrice: 1000, ModificationTimestamp: at(5) }),
    ];
    await sync.run(NEXT_RUN);

    expect(await find('A1')).toMatchObject({ latitude: 30.1, priceUsd: 1000 });
    expect(locate).toHaveBeenCalledTimes(1);
  });

  it('không nhập nhà cho thuê, thương mại, hay nhà đã bán từ trước', async () => {
    mls.state.homes = [
      fakeHome('A1', { PropertyType: 'Residential Lease' }),
      fakeHome('A2', { PropertyType: 'Commercial Sale' }),
      fakeHome('A3', { StandardStatus: 'Closed' }),
    ];
    await sync.run(NOW);
    expect(await prisma.listing.count()).toBe(0);
  });
});

describe('dừng giữa chừng', () => {
  it('lần sau chạy tiếp từ mốc đã lưu, không sót, không trùng', async () => {
    mls.state.pageSize = 2;
    mls.state.homes = [1, 2, 3, 4, 5].map((n) =>
      fakeHome(`A${n}`, { ModificationTimestamp: at(n) }),
    );
    mls.state.failures = [null, { status: 400 }];
    await sync.run(NOW);

    expect(await prisma.listing.count()).toBe(2);
    expect(await progress()).toMatchObject({
      modifiedSince: new Date(at(2)),
      lastError: 'MLS trả về HTTP 400',
      reconciledAt: null,
      lockedBy: null,
    });
    // Phần đã nhập vẫn phải hiện ra.
    expect(refresh).toHaveBeenCalledTimes(1);

    mls.state.reads = [];
    expect(await sync.run(NEXT_RUN)).toBe(3);
    expect(mls.state.reads[0]).toBe(`ModificationTimestamp ge ${at(2)}`);
    expect(await prisma.listing.count()).toBe(5);
  });

  it('bị giới hạn tốc độ thì chờ theo Retry-After rồi đọc tiếp', async () => {
    mls.state.homes = [fakeHome('A1')];
    mls.state.failures = [
      { status: 429, retryAfter: '0' },
      { status: 503, retryAfter: '0' },
    ];
    expect(await sync.run(NOW)).toBe(1);
  });

  it('phải chờ quá lâu thì để lượt sau', async () => {
    mls.state.failures = [{ status: 429, retryAfter: '3600' }];
    await sync.run(NOW);
    expect((await progress())?.lastError).toMatch(/chờ lâu/);
  });

  it('token hết hiệu lực sớm thì xin lại', async () => {
    mls.state.homes = [fakeHome('A1')];
    const before = mls.state.tokenRequests;
    mls.state.failures = [{ status: 401 }];
    expect(await sync.run(NOW)).toBe(1);
    expect(mls.state.tokenRequests).toBe(before + 2);
  });

  it('không gửi token theo link trang sau trỏ sang máy chủ khác', async () => {
    mls.state.pageSize = 1;
    mls.state.homes = [fakeHome('A1'), fakeHome('A2')];
    mls.state.nextLink = 'https://evil.example/Property';
    await sync.run(NOW);
    expect((await progress())?.lastError).toMatch(/máy chủ lạ/);
  });
});

describe('nhiều máy chủ', () => {
  it('chỉ một máy chạy', async () => {
    mls.state.homes = [fakeHome('A1')];
    const results = await Promise.all([sync.run(NOW), sync.run(NOW)]);
    expect(results.filter((changed) => changed === null)).toHaveLength(1);
    expect(await prisma.listing.count()).toBe(1);
  });

  it('khoá của máy đã chết thì hết hạn', async () => {
    await prisma.listingSync.create({
      data: { source: SOURCE, lockedBy: 'other', lockedUntil: new Date(NOW.getTime() + 1000) },
    });
    expect(await sync.run(NOW)).toBeNull();
    expect(await sync.run(NEXT_RUN)).toBe(0);
  });

  it('mất khoá giữa chừng thì dừng, không đụng tiến độ của máy mới', async () => {
    mls.state.homes = [fakeHome('A1', { Latitude: null })];
    locate.mockImplementation(async () => {
      await prisma.listingSync.updateMany({ data: { lockedBy: 'other' } });
      return null;
    });
    await sync.run(NOW);
    expect(await progress()).toMatchObject({
      lockedBy: 'other',
      modifiedSince: null,
      lastRunAt: null,
    });
  });
});

describe('nhà không còn được hiện', () => {
  it('bán xong thì đổi trạng thái, trang vẫn còn', async () => {
    mls.state.homes = [fakeHome('A1')];
    await sync.run(NOW);
    mls.state.homes = [
      fakeHome('A1', { StandardStatus: 'Closed', ListPrice: null, ModificationTimestamp: at(5) }),
    ];
    await sync.run(NEXT_RUN);
    const home = await find('A1');
    expect(home?.status).toBe('sold');
    await http().get(`/api/v1/listings/${home?.id}`).expect(200);
  });

  it('mỗi ngày đối chiếu: nhà bị xoá khỏi MLS thì ẩn khỏi tìm kiếm, trang vẫn còn', async () => {
    mls.state.homes = [fakeHome('A1'), fakeHome('A2')];
    await sync.run(NOW);
    mls.state.homes = [fakeHome('A2')];
    await sync.run(NEXT_RUN);
    expect((await find('A1'))?.status).toBe('active');

    await sync.run(NEXT_DAY);
    const home = await find('A1');
    expect(home?.status).toBe('off_market');
    expect((await find('A2'))?.status).toBe('active');
    await http().get(`/api/v1/listings/${home?.id}`).expect(200);
  });

  it('nguồn bỗng trống thì không ẩn hàng loạt', async () => {
    mls.state.homes = [fakeHome('A1')];
    await sync.run(NOW);
    mls.state.homes = [];
    await sync.run(NEXT_DAY);
    expect((await find('A1'))?.status).toBe('active');
    expect((await progress())?.lastError).toMatch(/không ẩn hàng loạt/);
  });

  it('đối chiếu nhập lại nhà lần trước hỏng dù nguồn không báo đổi', async () => {
    mls.state.homes = [fakeHome('A1', { Latitude: null })];
    await sync.run(NOW);
    expect(await find('A1')).toBeNull();
    locate.mockResolvedValue({ latitude: 30, longitude: -97 });
    await sync.run(NEXT_DAY);
    expect(await find('A1')).not.toBeNull();
  });

  it.each(['InternetEntireListingDisplayYN', 'InternetAddressDisplayYN'])(
    '%s là false thì ẩn cả trang, cho lại thì hiện lại',
    async (flag) => {
      mls.state.homes = [fakeHome('A1'), fakeHome('A2', { [flag]: false })];
      await sync.run(NOW);
      expect(await find('A2')).toBeNull();
      const id = (await find('A1'))?.id;

      mls.state.homes = [fakeHome('A1', { [flag]: false, ModificationTimestamp: at(5) })];
      await sync.run(NEXT_RUN);
      await http().get(`/api/v1/listings/${id}`).expect(404);

      mls.state.homes = [fakeHome('A1', { ModificationTimestamp: at(6) })];
      await sync.run(NEXT_RUN);
      await http().get(`/api/v1/listings/${id}`).expect(200);
    },
  );
});

describe('nhà từ MLS với người dùng', () => {
  it('agent, quản lý và ADMIN đều không sửa, xoá được, và không nằm trong trang quản lý', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const agent = await createUser(app, { role: 'AGENT', brokerageId });
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    const admin = await createUser(app, { role: 'ADMIN' });
    const data = { brokerageId, agentId: agent.id };
    const { id } = await createListing(app, { ...data, source: SOURCE, externalId: 'A1' });
    const own = await createListing(app, data);

    for (const user of [agent, manager, admin]) {
      const url = `/api/v1/listings/${id}`;
      await http().patch(url).set(user.auth).send({ priceUsd: 1 }).expect(403);
      await http().delete(url).set(user.auth).expect(403);
      const { body } = await http().get('/api/v1/listings/managed').set(user.auth).expect(200);
      expect(body.data.map((home: { id: string }) => home.id)).toEqual([own.id]);
    }
    await http()
      .patch(`/api/v1/listings/${own.id}`)
      .set(agent.auth)
      .send({ priceUsd: 1 })
      .expect(200);
  });

  it.each([
    [false, 0],
    [true, 1],
  ])('MLS_EMAILS_ALLOWED là %s thì gửi %i email báo nhà mới', async (allowed, count) => {
    overrides.MLS_EMAILS_ALLOWED = allowed;
    const user = await createUser(app, { emailVerified: true });
    const url = '/api/v1/saved-searches';
    const filters = { city: 'San Jose', state: 'CA' };
    const { body } = await http().post(url).set(user.auth).send({ filters }).expect(201);
    await http()
      .put(`${url}/${body.data.id}/email`)
      .set(user.auth)
      .send({ isOn: true, locale: 'en' })
      .expect(204);
    const hour = 3_600_000;
    await createListing(app, {
      source: SOURCE,
      externalId: 'A1',
      listedAt: new Date(Date.now() + hour),
    });

    await app.get(SearchEmailsService).sendDue(new Date(Date.now() + 25 * hour));
    expect(outbox).toHaveLength(count);
  });
});
