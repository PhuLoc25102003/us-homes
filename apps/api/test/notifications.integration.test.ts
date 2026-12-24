import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MAX_NOTIFICATIONS, type Notification } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type Auth = Record<string, string>;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const HOUR_MS = 3_600_000;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS);

async function read(auth: Auth) {
  const { body } = await http().get('/api/v1/notifications').set(auth).expect(200);
  return (body as { data: Notification[] }).data;
}
const seen = (auth: Auth, upTo: string) =>
  http().put('/api/v1/notifications/seen').set(auth).send({ upTo });

it('khách nhận 401', async () => {
  await http().get('/api/v1/notifications').expect(401);
  await http().put('/api/v1/notifications/seen').send({ upTo: new Date() }).expect(401);
});

describe('nhà đã lưu', () => {
  it('báo giảm giá, đổi trạng thái, ngày mở cửa xảy ra sau khi lưu, mới nhất trước', async () => {
    const buyer = await createUser(app);
    const listing = await createListing(app, { status: 'pending', priceUsd: 480_000 });
    const event = { listingId: listing.id, status: 'active' as const };
    await prisma.savedHome.create({
      data: { userId: buyer.id, listingId: listing.id, createdAt: hoursAgo(10) },
    });
    await prisma.listingPriceEvent.createMany({
      data: [
        { ...event, priceUsd: 500_000, previousPriceUsd: 510_000, createdAt: hoursAgo(11) },
        { ...event, priceUsd: 480_000, previousPriceUsd: 500_000, createdAt: hoursAgo(9) },
        { ...event, priceUsd: 490_000, previousPriceUsd: 480_000, createdAt: hoursAgo(8) },
        {
          ...event,
          status: 'pending',
          priceUsd: 490_000,
          previousPriceUsd: 490_000,
          createdAt: hoursAgo(7),
        },
      ],
    });
    await prisma.openHouse.create({
      data: {
        listingId: listing.id,
        startsAt: hoursAgo(-24),
        endsAt: hoursAgo(-26),
        timeZone: 'America/Los_Angeles',
        createdAt: hoursAgo(6),
      },
    });

    const news = await read(buyer.auth);
    expect(news.map(({ kind }) => kind)).toEqual(['open_house', 'home_status', 'price_cut']);
    expect(news[2]).toMatchObject({
      priceUsd: 480_000,
      cutUsd: 20_000,
      isNew: true,
      home: { id: listing.id, addressLine: listing.addressLine },
    });
    expect(JSON.stringify(news)).not.toContain('saved');

    const other = await createUser(app);
    expect(await read(other.auth)).toEqual([]);
  });

  it('chỉ trả vài việc mới nhất dù có rất nhiều', async () => {
    const buyer = await createUser(app);
    const listing = await createListing(app);
    await prisma.savedHome.create({
      data: { userId: buyer.id, listingId: listing.id, createdAt: hoursAgo(100) },
    });
    await prisma.listingPriceEvent.createMany({
      data: Array.from({ length: 30 }, (_, index) => ({
        listingId: listing.id,
        status: 'active' as const,
        priceUsd: 400_000 + index,
        previousPriceUsd: 500_000,
        createdAt: hoursAgo(index + 1),
      })),
    });
    const news = await read(buyer.auth);
    expect(news).toHaveLength(MAX_NOTIFICATIONS);
    expect(news[0]).toMatchObject({ priceUsd: 400_000 });
  });
});

describe('khách của nhân viên', () => {
  it('agent và quản lý thấy việc của mình, agent khác và công ty khác thì không', async () => {
    const [first, second] = [await createBrokerage(app), await createBrokerage(app)];
    const agent = await createUser(app, { role: 'AGENT', brokerageId: first.id });
    const colleague = await createUser(app, { role: 'AGENT', brokerageId: first.id });
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: first.id });
    const outsider = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: second.id });
    const listing = await createListing(app, { agentId: agent.id, brokerageId: first.id });
    const client = {
      listingId: listing.id,
      brokerageId: first.id,
      assignedAgentId: agent.id,
      name: 'Jane Secret',
      email: 'jane@example.com',
    };
    const lead = await prisma.lead.create({
      data: {
        ...client,
        createdAt: hoursAgo(5),
        tourReply: 'declined',
        tourRepliedAt: hoursAgo(3),
        homeSets: {
          create: { tokenHash: 'hash', expiresAt: hoursAgo(-100), answeredAt: hoursAgo(2) },
        },
      },
    });
    // Agent tự nhập khách gọi điện: không phải tin mới.
    await prisma.lead.create({ data: { ...client, status: 'contacted' } });
    await prisma.sellerRequest.create({
      data: {
        brokerageId: first.id,
        address: '9 Hidden Rd',
        phone: '4085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '127.0.0.1',
        assignedAgentId: agent.id,
        createdAt: hoursAgo(1),
      },
    });

    const news = await read(agent.auth);
    expect(news.map(({ kind }) => kind)).toEqual([
      'seller_request',
      'homes_answered',
      'visit_reply',
      'new_client',
    ]);
    expect(news[2]).toMatchObject({ leadId: lead.id, accepted: false });
    // Thông tin khách chỉ xem trong hộp thư, nơi có ghi nhật ký.
    expect(JSON.stringify(news)).not.toMatch(/Jane|jane@|Hidden|4085550100/);

    expect(await read(manager.auth)).toHaveLength(4);
    expect(await read(colleague.auth)).toEqual([]);
    expect(await read(outsider.auth)).toEqual([]);
  });

  it('khách trả lời giờ hẹn thì ghi lại lúc trả lời', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const agent = await createUser(app, { role: 'AGENT', brokerageId });
    const listing = await createListing(app, { agentId: agent.id, brokerageId });
    const lead = await prisma.lead.create({
      data: { listingId: listing.id, brokerageId, assignedAgentId: agent.id, name: 'Jane' },
    });
    const date = new Date(Date.now() + 48 * HOUR_MS).toISOString().slice(0, 10);
    const { body } = await http()
      .put(`/api/v1/leads/${lead.id}/tour`)
      .set(agent.auth)
      .send({ date, time: '14:30', timeZone: 'America/Los_Angeles' })
      .expect(200);
    const { token } = (body as { data: { token: string } }).data;
    await http().post('/api/v1/visit/reply').send({ token, reply: 'accepted', note: '' });
    expect((await read(agent.auth))[0]).toMatchObject({ kind: 'visit_reply', accepted: true });
  });
});

describe('PUT /notifications/seen', () => {
  it('việc sau mốc vẫn là mới, mốc không lùi và không nằm ở tương lai', async () => {
    const buyer = await createUser(app);
    const listing = await createListing(app);
    await prisma.savedHome.create({
      data: { userId: buyer.id, listingId: listing.id, createdAt: hoursAgo(10) },
    });
    const cut = (createdAt: Date) =>
      prisma.listingPriceEvent.create({
        data: {
          listingId: listing.id,
          status: 'active',
          priceUsd: 1,
          previousPriceUsd: 2,
          createdAt,
        },
      });
    await cut(hoursAgo(5));
    await cut(hoursAgo(3));
    const flags = async () => (await read(buyer.auth)).map(({ isNew }) => isNew);

    const [, older] = await read(buyer.auth);
    await seen(buyer.auth, older?.at ?? '').expect(204);
    expect(await flags()).toEqual([true, false]);

    await seen(buyer.auth, '2999-01-01T00:00:00.000Z').expect(204);
    expect(await flags()).toEqual([false, false]);
    await cut(new Date(Date.now() + 1000));
    expect(await flags()).toEqual([true, false, false]);

    await seen(buyer.auth, hoursAgo(9).toISOString()).expect(204);
    expect(await flags()).toEqual([true, false, false]);
    await seen(buyer.auth, 'yesterday').expect(400);
  });
});
