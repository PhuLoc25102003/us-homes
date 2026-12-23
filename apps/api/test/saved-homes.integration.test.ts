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

  it('ghi chú: chỉ người lưu đọc và sửa được, agent của nhà không thấy', async () => {
    const [a, b] = [await createUser(app), await createUser(app)];
    const agent = await createUser(app, { role: 'AGENT' });
    const { id } = await createListing(app, { agentId: agent.id });
    const url = `/api/v1/saved-homes/${id}`;
    const note = (body: object, auth = a.auth) => http().put(`${url}/note`).set(auth).send(body);
    const noteOf = async (auth: { cookie: string; origin: string }) =>
      (await http().get('/api/v1/saved-homes').set(auth).expect(200)).body.data[0].note;

    await http().put(`${url}/note`).send({ note: 'x' }).expect(401);
    await note({ note: 'Not saved yet' }).expect(404);
    for (const { auth } of [a, b]) await http().put(url).set(auth).expect(204);
    await note({ note: '  Loud street ' }).expect(204);
    await note({ note: 'Mine' }, b.auth).expect(204);
    expect(await noteOf(a.auth)).toBe('Loud street');
    expect(await noteOf(b.auth)).toBe('Mine');

    for (const path of [`/listings/${id}`, `/listings/${id}/edit`, '/listings/managed', '/leads']) {
      const { text } = await http().get(`/api/v1${path}`).set(agent.auth);
      expect(text).not.toContain('Loud street');
    }
    await note({ note: 'x'.repeat(501) }).expect(400);
    // Lưu lại không xoá ghi chú, bỏ lưu thì xoá.
    await http().put(url).set(a.auth).expect(204);
    expect(await noteOf(a.auth)).toBe('Loud street');
    await note({ note: '' }).expect(204);
    expect(await noteOf(a.auth)).toBe('');
  });

  it('sổ đi xem: chỉ người lưu đọc và sửa được, ghi đè cả điểm lẫn danh sách', async () => {
    const [a, b] = [await createUser(app), await createUser(app)];
    const agent = await createUser(app, { role: 'AGENT' });
    const { id } = await createListing(app, { agentId: agent.id });
    const url = `/api/v1/saved-homes/${id}`;
    const visit = (body: object, auth = a.auth) => http().put(`${url}/visit`).set(auth).send(body);
    const visitOf = async (auth: { cookie: string; origin: string }) => {
      const { body } = await http().get('/api/v1/saved-homes').set(auth).expect(200);
      const { rating, checks } = body.data[0];
      return { rating, checks };
    };
    const seen = { rating: 4, checks: { roof: 'good', water: 'problem' } };

    await http().put(`${url}/visit`).send(seen).expect(401);
    await visit(seen).expect(404);
    for (const { auth } of [a, b]) await http().put(url).set(auth).expect(204);
    expect(await visitOf(a.auth)).toEqual({ rating: null, checks: {} });
    await visit(seen).expect(204);
    expect(await visitOf(a.auth)).toEqual(seen);
    expect(await visitOf(b.auth)).toEqual({ rating: null, checks: {} });
    for (const path of [`/listings/${id}`, `/listings/${id}/edit`, '/listings/managed', '/leads']) {
      const { text } = await http().get(`/api/v1${path}`).set(agent.auth);
      expect(text).not.toContain('"checks"');
    }

    for (const bad of [
      { ...seen, rating: 6 },
      { ...seen, rating: 0 },
      { rating: 3 },
      { rating: 3, checks: { roof: 'bad' } },
    ]) {
      await visit(bad).expect(400);
    }
    await visit({ rating: null, checks: { yard: 'good' } }).expect(204);
    expect(await visitOf(a.auth)).toEqual({ rating: null, checks: { yard: 'good' } });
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
