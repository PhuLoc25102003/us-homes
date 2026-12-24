import type { AddressInfo } from 'node:net';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { LIVE_PATH, type LiveSignal } from '@homes/shared';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { LiveGateway } from '../src/infrastructure/live/live.gateway';
import { LiveService } from '../src/infrastructure/live/live.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

const ORIGIN = 'http://localhost:3000';
const READY = { type: 'ready' };
type User = Awaited<ReturnType<typeof createUser>>;
let app: NestFastifyApplication;
let prisma: PrismaService;
let url: string;
const sockets: WebSocket[] = [];
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
  await app.listen(0, '127.0.0.1');
  url = `ws://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}${LIVE_PATH}`;
});
beforeEach(() => resetDatabase(prisma));
afterEach(() => {
  for (const socket of sockets.splice(0)) socket.terminate();
});
afterAll(() => app.close());

const ticketOf = async (user: User) =>
  (
    (await http().post('/api/v1/notifications/live-ticket').set(user.auth).expect(201)).body as {
      data: { ticket: string };
    }
  ).data.ticket;

/** Mở đường, gửi `ticket`, rồi ghi lại mọi tín hiệu và mã đóng. */
function connect(ticket: string, origin = ORIGIN) {
  const socket = new WebSocket(url, { origin });
  sockets.push(socket);
  const seen = { signals: [] as LiveSignal[], closed: 0, socket };
  socket.on('open', () => socket.send(ticket));
  socket.on('message', (data: Buffer) =>
    seen.signals.push(JSON.parse(data.toString()) as LiveSignal),
  );
  socket.on('close', (code) => (seen.closed = code));
  return seen;
}
async function listen(user: User) {
  const seen = connect(await ticketOf(user));
  await vi.waitFor(() => expect(seen.signals).toEqual([READY]));
  return seen;
}
/** Đủ lâu để một tín hiệu gửi nhầm kịp tới. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

async function setup() {
  const { id: brokerageId } = await createBrokerage(app);
  const agent = await createUser(app, { role: 'AGENT', brokerageId });
  const other = await createUser(app, {
    role: 'AGENT',
    brokerageId: (await createBrokerage(app)).id,
  });
  const buyer = await createUser(app, {});
  const stranger = await createUser(app, {});
  const listing = await createListing(app, { agentId: agent.id, brokerageId });
  const { id } = await prisma.lead.create({
    data: {
      listingId: listing.id,
      brokerageId,
      assignedAgentId: agent.id,
      senderId: buyer.id,
      name: 'Jane',
      email: 'other-address@example.com',
      status: 'contacted',
    },
  });
  return { agent, other, buyer, stranger, listing, id };
}

describe('mở đường', () => {
  it('khách chưa đăng nhập không lấy được vé', () =>
    http().post('/api/v1/notifications/live-ticket').set('Origin', ORIGIN).expect(401));

  it('từ chối vé sai, vé hết hạn và trang web lạ', async () => {
    const user = await createUser(app, {});
    const ticket = await ticketOf(user);
    const wrong = connect('nope');
    const strange = connect(ticket, 'https://evil.example');
    await vi.waitFor(() => expect([wrong.closed, strange.closed]).toEqual([1008, 1008]));
    expect([...wrong.signals, ...strange.signals]).toEqual([]);

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 31_000 });
    try {
      expect(await app.get(LiveService).readTicket(ticket)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('dọn đường không còn trả lời', async () => {
    const seen = await listen(await createUser(app, {}));
    const gateway = app.get(LiveGateway);
    seen.socket.pause();
    gateway.ping();
    gateway.ping();
    seen.socket.resume();
    await vi.waitFor(() => expect(seen.closed).toBe(1006));
  });
});

describe('báo việc mới', () => {
  it('khách viết thì công ty đó biết, công ty khác thì không; agent trả lời thì đúng khách biết', async () => {
    const { agent, other, buyer, stranger, id } = await setup();
    const [a, o, b, s] = await Promise.all([agent, other, buyer, stranger].map(listen));

    await http()
      .post(`/api/v1/users/me/messages/${id}/replies`)
      .set(buyer.auth)
      .send({ message: 'Any news?' })
      .expect(201);
    await vi.waitFor(() => expect(a!.signals).toEqual([READY, { type: 'changed', leadId: id }]));
    expect(b!.signals).toEqual([READY]);

    // Tin đang mở tải đúng cuộc trò chuyện này, không ghi thêm nhật ký xem.
    const conversation = `/api/v1/leads/${id}/conversation`;
    const { body } = await http().get(conversation).set(agent.auth).expect(200);
    expect(body.data).toMatchObject({
      replyCount: 1,
      replies: [{ fromClient: true, message: 'Any news?' }],
    });
    expect(JSON.stringify(body)).not.toMatch(/jane|other-address/i);
    await http().get(conversation).expect(401);
    await http().get(conversation).set(buyer.auth).expect(403);
    await http().get(conversation).set(other.auth).expect(404);
    expect(await prisma.auditLog.count()).toBe(0);

    await http()
      .post(`/api/v1/leads/${id}/replies`)
      .set(agent.auth)
      .send({ message: 'Yes.' })
      .expect(201);
    await vi.waitFor(() => expect(b!.signals).toEqual([READY, { type: 'changed' }]));
    await settle();
    expect([o!.signals, s!.signals]).toEqual([[READY], [READY]]);
  });

  it('khách trả lời giờ hẹn thì công ty biết đúng cuộc trò chuyện, bấm lại không báo thêm', async () => {
    const { agent, other, buyer, id } = await setup();
    await prisma.lead.update({
      where: { id },
      data: { tourStartsAt: new Date(Date.now() + 86_400_000), tourTimeZone: 'America/New_York' },
    });
    const [a, o] = await Promise.all([agent, other].map(listen));
    const answer = () =>
      http()
        .put(`/api/v1/users/me/messages/${id}/visit`)
        .set(buyer.auth)
        .send({ reply: 'accepted', note: '' })
        .expect(200);
    await answer();
    await answer();
    await settle();
    expect(a!.signals).toEqual([READY, { type: 'changed', leadId: id }]);
    expect(o!.signals).toEqual([READY]);
    const { body } = await http()
      .get(`/api/v1/leads/${id}/conversation`)
      .set(agent.auth)
      .expect(200);
    expect(body.data.tour).toMatchObject({ reply: 'accepted' });
  });

  it('đổi người phụ trách yêu cầu bán thì chủ nhà đang mở trang biết ngay, người lạ thì không', async () => {
    const { agent, buyer, stranger, listing } = await setup();
    const { id } = await prisma.sellerRequest.create({
      data: {
        brokerageId: listing.brokerageId!,
        senderId: buyer.id,
        address: '12 Main St, San Jose, CA',
        phone: '+14085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '10.0.0.1',
      },
    });
    const [b, s] = await Promise.all([buyer, stranger].map(listen));
    await http()
      .put(`/api/v1/seller-requests/${id}/agent`)
      .set(agent.auth)
      .send({ agentId: agent.id })
      .expect(204);
    await vi.waitFor(() => expect(b!.signals).toEqual([READY, { type: 'changed' }]));
    await settle();
    expect(s!.signals).toEqual([READY]);
  });

  it('nhà đổi giá thì chỉ người đã lưu nhà biết', async () => {
    const { agent, buyer, stranger, listing } = await setup();
    await prisma.savedHome.create({ data: { userId: buyer.id, listingId: listing.id } });
    const [b, s] = await Promise.all([buyer, stranger].map(listen));
    await http()
      .patch(`/api/v1/listings/${listing.id}`)
      .set(agent.auth)
      .send({ priceUsd: 450_000 })
      .expect(200);
    await vi.waitFor(() => expect(b!.signals).toEqual([READY, { type: 'changed' }]));
    await settle();
    expect(s!.signals).toEqual([READY]);
  });
});
