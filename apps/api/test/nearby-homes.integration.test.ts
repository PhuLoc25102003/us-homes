import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BoundaryService } from '../src/infrastructure/geocoding/boundary.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  await resetDatabase(prisma);
  vi.spyOn(app.get(BoundaryService), 'find').mockResolvedValue(null);
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => app.close());

const HERE = { latitude: 37.3, longitude: -121.9 };
/** Một độ vĩ dài khoảng 69 dặm. */
const north = (miles: number) => ({ ...HERE, latitude: HERE.latitude + miles / 69.1 });

const nearby = (near: object, status = 200) =>
  request(app.getHttpServer()).post('/api/v1/listings/nearby').send({ near }).expect(status);

describe('nhà gần khách', () => {
  it('khách chưa đăng nhập thấy nhà đang bán, gần nhất trước, kèm khoảng cách', async () => {
    const far = await createListing(app, north(8));
    const near = await createListing(app, north(1));
    const middle = await createListing(app, north(4));
    const alsoFar = await createListing(app, north(9));
    await createListing(app, { ...north(2), status: 'sold' });
    await createListing(app, { ...north(2), deletedAt: new Date() });
    await createListing(app, north(20));

    const { body, headers } = await nearby(HERE);

    expect(body.data.map(({ id }: { id: string }) => id)).toEqual(
      [near, middle, far, alsoFar].map(({ id }) => id),
    );
    expect(body.data[0].distanceMiles).toBeCloseTo(1, 0);
    expect(body.data[2].distanceMiles).toBeCloseTo(8, 0);
    expect(body.meta).toEqual({ isPlaceFound: true, radiusMiles: 10 });
    // Câu trả lời phụ thuộc vị trí của khách nên không ai được giữ lại.
    expect(headers['cache-control']).toBe('no-store');
  });

  it('ít nhà thì nới bán kính, và nói bán kính vừa đủ', async () => {
    await createListing(app, north(2));
    await createListing(app, north(40));
    const { body } = await nearby(HERE);
    expect(body.data).toHaveLength(2);
    expect(body.meta.radiusMiles).toBe(50);
  });

  it('đo đúng cả theo chiều đông tây', async () => {
    await createListing(app, { ...HERE, longitude: HERE.longitude + 9.5 / 54.9 });
    const { body } = await nearby(HERE);
    expect(body.data[0].distanceMiles).toBeCloseTo(9.5, 0);
    expect(body.meta.radiusMiles).toBe(10);
  });

  it('ở ngoài Mỹ thì danh sách trống, không lỗi', async () => {
    await createListing(app);
    const { body } = await nearby({ latitude: 10.78, longitude: 106.7 });
    expect(body).toEqual({ data: [], meta: { isPlaceFound: true, radiusMiles: 250 } });
    await nearby({ latitude: 90, longitude: 180 });
  });

  it('làm tròn vị trí: hai điểm cách nhau vài trăm mét cho cùng một kết quả', async () => {
    await createListing(app, north(3));
    const [a, b] = await Promise.all([
      nearby({ latitude: 37.3012, longitude: -121.9034 }),
      nearby({ latitude: 37.2988, longitude: -121.8981 }),
    ]);
    expect(a.body).toEqual(b.body);
  });

  it('tìm quanh thành phố hay ZIP, không phân biệt hoa thường', async () => {
    await createListing(app);
    await createListing(app, { ...north(5), postalCode: '95134' });
    const city = await nearby({ city: 'san jose', state: 'ca' });
    expect(city.body.data).toHaveLength(2);
    const zip = await nearby({ zip: '95134' });
    expect(zip.body.data[0]).toMatchObject({ postalCode: '95134', distanceMiles: 0 });
  });

  it('thành phố trùng tên mà không kèm bang thì lấy bang nhiều nhà hơn', async () => {
    const illinois = { city: 'Springfield', state: 'IL', latitude: 39.8, longitude: -89.6 };
    await createListing(app, illinois);
    await createListing(app, illinois);
    await createListing(app, { ...illinois, state: 'MA', latitude: 42.1, longitude: -72.6 });
    const { body } = await nearby({ city: 'Springfield' });
    expect(body.data.map(({ state }: { state: string }) => state)).toEqual(['IL', 'IL']);
  });

  it('nơi chưa có nhà thì lấy giữa ranh giới; không biết nơi đó thì nói vậy', async () => {
    await createListing(app, north(20));
    const unknown = await nearby({ city: 'Nowhere', state: 'CA' });
    expect(unknown.body).toEqual({ data: [], meta: { isPlaceFound: false, radiusMiles: 10 } });

    const [w, s, e, n] = [-122, 37.2, -121.8, 37.4];
    const square = [
      [
        [
          [w, s],
          [e, s],
          [e, n],
          [w, n],
          [w, s],
        ],
      ],
    ];
    vi.mocked(app.get(BoundaryService).find).mockResolvedValue(square);
    const { body } = await nearby({ city: 'Campbell', state: 'CA' });
    expect(body.data[0].distanceMiles).toBeCloseTo(20, 0);
    expect(body.meta).toEqual({ isPlaceFound: true, radiusMiles: 25 });
  });

  it.each([
    ['chỉ có bang', { state: 'CA' }],
    ['ZIP sai', { zip: '9511' }],
    ['toạ độ ngoài trái đất', { latitude: 137, longitude: 0 }],
    ['thiếu kinh độ', { latitude: 37 }],
  ])('%s thì 400', async (_name, near) => {
    const { body } = await nearby(near, 400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});
