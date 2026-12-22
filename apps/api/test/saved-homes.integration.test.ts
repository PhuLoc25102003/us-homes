import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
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

const savedIds = async (auth: { cookie: string; origin: string }) => {
  const { body } = await http().get('/api/v1/saved-homes').set(auth).expect(200);
  return (body.data as { id: string }[]).map((home) => home.id);
};

describe('saved-homes', () => {
  it('khách nhận 401', async () => {
    await http().get('/api/v1/saved-homes').expect(401);
    await http().put('/api/v1/saved-homes/any').expect(401);
  });

  it('B không đọc và không xoá được nhà A đã lưu', async () => {
    const [a, b] = [await createUser(app), await createUser(app)];
    const listing = await createListing(app);
    const url = `/api/v1/saved-homes/${listing.id}`;

    await http().put(url).set(a.auth).expect(204);
    expect(await savedIds(b.auth)).toEqual([]);

    await http().delete(url).set(b.auth).expect(204);
    expect(await savedIds(a.auth)).toEqual([listing.id]);
  });

  it('lưu hai lần chỉ có một bản, bỏ lưu thì mất', async () => {
    const user = await createUser(app);
    const listing = await createListing(app);
    const url = `/api/v1/saved-homes/${listing.id}`;

    await http().put(url).set(user.auth).expect(204);
    await http().put(url).set(user.auth).expect(204);
    expect(await savedIds(user.auth)).toEqual([listing.id]);

    await http().delete(url).set(user.auth).expect(204);
    expect(await savedIds(user.auth)).toEqual([]);
  });

  it('listing không tồn tại trả 404', async () => {
    const user = await createUser(app);
    const { body } = await http()
      .put('/api/v1/saved-homes/does-not-exist')
      .set(user.auth)
      .expect(404);
    expect(body.error.code).toBe('LISTING_NOT_FOUND');
  });
});
