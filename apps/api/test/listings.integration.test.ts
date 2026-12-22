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

  it('chủ sở hữu lấy từ phiên, bỏ qua giá trị client gửi', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const other = await createUser(app, { role: 'AGENT' });
    const { body } = await http()
      .post('/api/v1/listings')
      .set(agent.auth)
      .send({ ...NEW_LISTING, agentId: other.id, brokerageId: 'other-brokerage' })
      .expect(201);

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
});
