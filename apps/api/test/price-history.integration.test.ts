import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  const geocoding = { locate: vi.fn().mockResolvedValue({ latitude: 37.3, longitude: -121.9 }) };
  app = await createTestApp({}, {}, { geocoding });
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const URL = '/api/v1/listings';
const http = () => request(app.getHttpServer());

async function addHome(priceUsd = 500_000) {
  const agent = await createUser(app, { role: 'AGENT' });
  const { body } = await http()
    .post(URL)
    .set(agent.auth)
    .send({
      type: 'condo',
      priceUsd,
      beds: 2,
      baths: 1,
      addressLine: '5 Market St',
      city: 'San Jose',
      state: 'CA',
      postalCode: '95113',
    })
    .expect(201);
  return { agent, id: body.data.id as string };
}
const edit = (agent: User, id: string, body: object) =>
  http().patch(`${URL}/${id}`).set(agent.auth).send(body).expect(200);
const detail = async (id: string) => (await http().get(`${URL}/${id}`).expect(200)).body.data;
const cutOnCard = async () =>
  (await http().get(URL).expect(200)).body.data[0]?.priceCutUsd as number | null;
/** Lùi mọi dòng lịch sử đang có về trước. */
const age = (days: number) =>
  prisma.$executeRaw`UPDATE "ListingPriceEvent" SET "createdAt" = "createdAt" - ${days} * INTERVAL '1 day'`;

describe('lịch sử giá', () => {
  it('ghi lúc đăng, mỗi lần đổi giá hoặc trạng thái; lưu mà không đổi thì không ghi', async () => {
    const { agent, id } = await addHome();
    expect((await detail(id)).priceHistory).toMatchObject([{ changeUsd: null, status: 'active' }]);

    await edit(agent, id, { priceUsd: 500_000, status: 'active', description: 'New' });
    expect((await detail(id)).priceHistory).toHaveLength(1);

    await edit(agent, id, { priceUsd: 480_000 });
    await edit(agent, id, { status: 'pending' });
    await edit(agent, id, { priceUsd: 490_000, status: 'active' });
    expect((await detail(id)).priceHistory).toMatchObject([
      { priceUsd: 490_000, changeUsd: 10_000, status: 'active' },
      { priceUsd: 480_000, changeUsd: 0, status: 'pending' },
      { priceUsd: 480_000, changeUsd: -20_000, status: null },
      { priceUsd: 500_000, changeUsd: null, status: 'active' },
    ]);
  });

  it('hai người đổi giá cùng lúc: các dòng nối tiếp nhau, không mất giá nào', async () => {
    const { agent, id } = await addHome();
    await Promise.all([490_000, 480_000, 470_000].map((priceUsd) => edit(agent, id, { priceUsd })));
    const events = await prisma.listingPriceEvent.findMany({ where: { listingId: id } });
    expect(events).toHaveLength(4);
    const { priceUsd } = await prisma.listing.findUniqueOrThrow({ where: { id } });
    // Mỗi giá là giá trước của đúng một dòng, trừ giá đang có.
    const before = events.flatMap(({ previousPriceUsd }) => previousPriceUsd ?? []);
    expect([...before, priceUsd].sort()).toEqual([470_000, 480_000, 490_000, 500_000]);
  });
});

describe('nhãn giảm giá', () => {
  it('là số tiền giảm so với 14 ngày trước, ở cả thẻ và trang nhà', async () => {
    const { agent, id } = await addHome();
    await age(30);
    expect(await cutOnCard()).toBeNull();
    await edit(agent, id, { priceUsd: 490_000 });
    await edit(agent, id, { priceUsd: 475_000 });
    expect(await cutOnCard()).toBe(25_000);
    expect((await detail(id)).priceCutUsd).toBe(25_000);
    await age(15);
    expect(await cutOnCard()).toBeNull();
    expect((await detail(id)).priceCutUsd).toBeNull();
  });

  it('tăng giá, hoặc tăng rồi giảm về giá cũ, không phải là giảm giá', async () => {
    const { agent, id } = await addHome();
    await age(30);
    await edit(agent, id, { priceUsd: 550_000 });
    expect(await cutOnCard()).toBeNull();
    await edit(agent, id, { priceUsd: 500_000 });
    expect(await cutOnCard()).toBeNull();
  });

  it('nhà đã bán không còn nhãn', async () => {
    const { agent, id } = await addHome();
    await edit(agent, id, { priceUsd: 450_000, status: 'sold' });
    expect((await detail(id)).priceCutUsd).toBeNull();
  });

  it('nhà chưa có dòng lịch sử nào vẫn hiện bình thường', async () => {
    const { id } = await addHome();
    await prisma.listingPriceEvent.deleteMany();
    expect(await detail(id)).toMatchObject({ priceHistory: [], priceCutUsd: null });
  });
});
