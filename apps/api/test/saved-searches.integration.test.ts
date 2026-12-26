import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const URL = '/api/v1/saved-searches';
const http = () => request(app.getHttpServer());
type Auth = { cookie: string; origin: string };
const list = async (auth: Auth) =>
  (await http().get(URL).set(auth).expect(200)).body.data as {
    id: string;
    filters: object;
    newCount: number;
  }[];
const save = async (auth: Auth, filters: object) =>
  (await http().post(URL).set(auth).send({ filters }).expect(201)).body.data.id as string;
const future = () => new Date(Date.now() + 60_000);

describe('saved-searches', () => {
  it('khách nhận 401', async () => {
    await http().get(URL).expect(401);
    await http()
      .post(URL)
      .send({ filters: { city: 'Austin' } })
      .expect(401);
    await http().post(`${URL}/any/viewed`).expect(401);
    await http().delete(`${URL}/any`).expect(401);
  });

  it('lưu được điều kiện thêm, từ khoá khác hoa thường là một tìm kiếm', async () => {
    const user = await createUser(app);
    const id = await save(user.auth, { keyword: 'Pool', maxHoa: 0, minYear: 1990, minSqft: 900 });
    expect(await save(user.auth, { keyword: 'pool', maxHoa: 0, minYear: 1990, minSqft: 900 })).toBe(
      id,
    );
    const home = { listedAt: future(), sqft: 950, yearBuilt: 1995 };
    await createListing(app, { ...home, description: 'Big pool' });
    await createListing(app, { ...home, description: 'No water' });
    expect(await list(user.auth)).toMatchObject([{ id, newCount: 1 }]);
  });

  it('lưu được đặc điểm, thứ tự chọn khác nhau là một tìm kiếm', async () => {
    const user = await createUser(app);
    const id = await save(user.auth, { features: 'pool,fireplace', minGarage: 2 });
    expect(await save(user.auth, { features: 'fireplace,pool', minGarage: 2 })).toBe(id);
    const home = { listedAt: future(), garageSpaces: 2 };
    await createListing(app, { ...home, features: ['fireplace', 'pool'] });
    await createListing(app, { ...home, features: ['pool'] });
    expect(await list(user.auth)).toMatchObject([{ id, newCount: 1 }]);
  });

  it('chỉ đếm nhà đang bán khớp bộ lọc và đăng sau lần xem cuối', async () => {
    const user = await createUser(app);
    await createListing(app, { listedAt: new Date('2026-01-01') });
    const id = await save(user.auth, { city: 'san jose', state: 'CA', maxPrice: 600_000 });
    expect(await list(user.auth)).toEqual([
      {
        id,
        filters: { city: 'san jose', state: 'CA', maxPrice: 600_000 },
        newCount: 0,
        email: 'off',
      },
    ]);

    await createListing(app, { listedAt: future() });
    await createListing(app, { listedAt: future(), status: 'sold' });
    await createListing(app, { listedAt: future(), deletedAt: new Date() });
    await createListing(app, { listedAt: future(), priceUsd: 700_000 });
    await createListing(app, { listedAt: future(), city: 'Austin', state: 'TX' });
    expect((await list(user.auth))[0]?.newCount).toBe(1);
  });

  it('xem rồi thì không còn là nhà mới', async () => {
    const user = await createUser(app);
    const id = await save(user.auth, { city: 'San Jose' });
    await prisma.savedSearch.update({ where: { id }, data: { lastViewedAt: new Date(0) } });
    await createListing(app);
    expect((await list(user.auth))[0]?.newCount).toBe(1);
    await http().post(`${URL}/${id}/viewed`).set(user.auth).expect(204);
    expect((await list(user.auth))[0]?.newCount).toBe(0);
  });

  it('cùng bộ lọc chỉ lưu một bản, không kể thứ tự và chữ hoa', async () => {
    const user = await createUser(app);
    const first = await save(user.auth, { city: 'Austin', beds: 2 });
    expect(await save(user.auth, { beds: 2, city: 'AUSTIN' })).toBe(first);
    expect(await list(user.auth)).toHaveLength(1);
  });

  it('B không đọc, không đánh dấu và không xoá được của A', async () => {
    const [a, b] = [await createUser(app), await createUser(app)];
    const id = await save(a.auth, { city: 'San Jose' });
    await prisma.savedSearch.update({ where: { id }, data: { lastViewedAt: new Date(0) } });
    await createListing(app);

    expect(await list(b.auth)).toEqual([]);
    await http().post(`${URL}/${id}/viewed`).set(b.auth).expect(204);
    await http().delete(`${URL}/${id}`).set(b.auth).expect(204);
    expect(await list(a.auth)).toMatchObject([{ id, newCount: 1 }]);

    await http().delete(`${URL}/${id}`).set(a.auth).expect(204);
    expect(await list(a.auth)).toEqual([]);
  });

  it('không có điều kiện hoặc giá quá lớn trả 400, quá 20 bản trả 422', async () => {
    const user = await createUser(app);
    for (const filters of [{}, { status: 'sold' }, { maxPrice: 99_999_999_999 }]) {
      await http().post(URL).set(user.auth).send({ filters }).expect(400);
    }
    for (let price = 1; price <= 20; price += 1) await save(user.auth, { minPrice: price });
    const { body } = await http()
      .post(URL)
      .set(user.auth)
      .send({ filters: { minPrice: 21 } })
      .expect(422);
    expect(body.error.code).toBe('SAVED_SEARCH_LIMIT');
    // Đã đủ 20 thì lưu lại bản cũ vẫn được.
    await save(user.auth, { minPrice: 1 });
  });
});
