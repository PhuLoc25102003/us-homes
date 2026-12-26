import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MySale, Notification, SellerRequest } from '@homes/shared';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;
const outbox: Mail[] = [];
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp({}, {}, { outbox });
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  outbox.length = 0;
  await resetDatabase(prisma);
});
afterAll(() => app.close());

const REQUESTS = '/api/v1/seller-requests';
const MINE = '/api/v1/users/me/sales';
const ADDRESS = '12 Main St, San Jose, CA';
const anyone = { origin: 'http://localhost:3000' };

/** Chủ nhà gửi yêu cầu lúc đã đăng nhập, Ann phụ trách. */
async function setUp() {
  const { id: brokerageId } = await createBrokerage(app);
  const agent = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann Agent' });
  const owner = await createUser(app, { displayName: 'Olive Owner', emailVerified: true });
  const { body } = await http()
    .post(REQUESTS)
    .set({ ...owner.auth, ...freshIp() })
    .send({
      address: ADDRESS,
      phone: '(408) 555-0100',
      contactConsent: true,
      consentText: 'I agree.',
      locale: 'es',
    })
    .expect(202);
  const id = body.data.id as string;
  await prisma.sellerRequest.update({ where: { id }, data: { assignedAgentId: agent.id } });
  outbox.length = 0;
  return { brokerageId, agent, owner, id };
}
const salesOf = async ({ auth }: User) =>
  (await http().get(MINE).set(auth).expect(200)).body.data as MySale[];
const requestsOf = async ({ auth }: User) =>
  (await http().get(REQUESTS).set(auth).expect(200)).body.data as SellerRequest[];
const newsOf = async ({ auth }: User) =>
  (await http().get('/api/v1/notifications').set(auth).expect(200)).body.data as Notification[];
const answer = (user: User, id: string, message = 'I can visit on Monday.') =>
  http().post(`${REQUESTS}/${id}/replies`).set(user.auth).send({ message });
const write = (user: User, id: string, message = 'Monday works.') =>
  http().post(`${MINE}/${id}/replies`).set(user.auth).send({ message });
const link = (user: User, id: string, listingId: string | null) =>
  http().put(`${REQUESTS}/${id}/home`).set(user.auth).send({ listingId });

describe('nhà tôi muốn bán', () => {
  it('chỉ thấy yêu cầu mình gửi, không có ghi chú nội bộ của công ty', async () => {
    const { owner, id } = await setUp();
    await prisma.sellerRequest.update({ where: { id }, data: { note: 'Secret note' } });
    const { body, text } = await http().get(MINE).set(owner.auth).expect(200);
    expect(body.data).toMatchObject([
      { id, address: ADDRESS, agentName: 'Ann Agent', home: null, replies: [], replyCount: 0 },
    ]);
    expect(text).not.toMatch(/Secret|"status"|remindOn|phone/);
    expect(await salesOf(await createUser(app))).toEqual([]);
    await http().get(MINE).expect(401);
  });

  it('gửi lúc không đăng nhập thì không thuộc tài khoản nào', async () => {
    const { brokerageId, agent } = await setUp();
    const { id } = await prisma.sellerRequest.create({
      data: {
        brokerageId,
        address: '9 Elm St',
        phone: '+14085550101',
        consentText: 'x',
        consentAt: new Date(),
        consentIp: '10.0.0.1',
      },
    });
    const [request] = await requestsOf(agent);
    expect(request).toMatchObject({ id, hasAccount: false });
    await answer(agent, id).expect(422);
    expect(await prisma.sellerReply.count()).toBe(0);
  });

  it('có trong bản dữ liệu tải về', async () => {
    const { owner, id } = await setUp();
    await write(owner, id).expect(201);
    const { body } = await http().get('/api/v1/users/me/export').set(owner.auth).expect(200);
    expect(body.data.sellerRequests).toMatchObject([
      { address: ADDRESS, messages: [{ message: 'Monday works.' }] },
    ]);
  });
});

describe('nhắn tin', () => {
  it('agent viết thì chủ nhà đọc được trên web, có thông báo và mail đúng ngôn ngữ', async () => {
    const { agent, owner, id } = await setUp();
    await answer(agent, id).expect(201);
    expect(await salesOf(owner)).toMatchObject([
      {
        replyCount: 1,
        replies: [
          { fromClient: false, senderName: 'Ann Agent', message: 'I can visit on Monday.' },
        ],
      },
    ]);
    expect(await requestsOf(agent)).toMatchObject([{ status: 'contacted', hasAccount: true }]);
    expect(outbox).toMatchObject([{ to: owner.email, subject: `Sobre ${ADDRESS}` }]);
    expect(await newsOf(owner)).toMatchObject([
      { kind: 'seller_reply', requestId: id, address: ADDRESS },
    ]);
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'seller-request.reply' },
    });
    expect(log).toMatchObject({ actorId: agent.id, entityId: id });
    expect(JSON.stringify(log)).not.toContain('Monday');
  });

  it('email chưa xác minh thì không gửi mail, vẫn đọc được trên web', async () => {
    const { agent, owner, id } = await setUp();
    await prisma.user.update({ where: { id: owner.id }, data: { emailVerified: false } });
    await answer(agent, id).expect(201);
    expect(outbox).toEqual([]);
    expect(await salesOf(owner)).toMatchObject([{ replyCount: 1 }]);
  });

  it('chủ nhà viết lại thì việc chờ trả lời, viết liền hai lời chỉ gửi một mail', async () => {
    const { agent, owner, id } = await setUp();
    await answer(agent, id).expect(201);
    outbox.length = 0;
    await write(owner, id).expect(201);
    await write(owner, id, 'At ten?').expect(201);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: agent.email });
    expect(outbox[0]!.text).toContain(`tab=sellers&message=${id}`);
    expect(outbox[0]!.text).not.toContain('Monday');
    expect(await requestsOf(agent)).toMatchObject([{ status: 'new', replyCount: 3 }]);
    const news = await newsOf(agent);
    expect(news.map(({ kind }) => kind).sort()).toEqual(['seller_message', 'seller_request']);
    expect(JSON.stringify(news)).not.toContain('Main St');
    const { body } = await http().get(`${REQUESTS}/${id}/conversation`).set(agent.auth).expect(200);
    expect(body.data).toMatchObject({ status: 'new', replyCount: 3 });
  });

  it('nhắn liền 20 lời trong một phút vẫn được, lời 21 mới bị chặn', async () => {
    const { owner, id } = await setUp();
    for (let n = 1; n <= 20; n += 1) await write(owner, id, `Line ${n}`).expect(201);
    await write(owner, id).expect(429);
  });

  it('người khác, đồng nghiệp không phụ trách và công ty khác không đọc hay viết được', async () => {
    const { brokerageId, id } = await setUp();
    const stranger = await createUser(app);
    await write(stranger, id).expect(404);
    await http().get(`${MINE}/${id}/report`).set(stranger.auth).expect(404);
    await http().post(`${MINE}/${id}/replies`).set(anyone).send({ message: 'Hi' }).expect(401);
    await answer(stranger, id).expect(403);
    const other = await createBrokerage(app);
    for (const user of [
      await createUser(app, { role: 'AGENT', brokerageId }),
      await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id }),
    ]) {
      await answer(user, id).expect(404);
      await link(user, id, null).expect(404);
      await http().get(`${REQUESTS}/${id}/conversation`).set(user.auth).expect(404);
    }
    expect(await prisma.sellerReply.count()).toBe(0);
  });
});

describe('đã đọc và chưa đọc', () => {
  const unread = async ({ auth }: User) =>
    (await http().get('/api/v1/leads/counts').set(auth).expect(200)).body.data
      .unreadSellerRequests as number;
  const read = (user: User, id: string) => http().put(`${REQUESTS}/${id}/read`).set(user.auth);

  it('mở là đã đọc, chủ nhà viết thêm thì chưa đọc lại, trả lời xong thì hết', async () => {
    const { agent, owner, id } = await setUp();
    expect(await unread(agent)).toBe(1);
    expect(await requestsOf(agent)).toMatchObject([{ isUnread: true }]);
    await read(agent, id).expect(204);
    expect(await unread(agent)).toBe(0);
    expect(await requestsOf(agent)).toMatchObject([{ isUnread: false, status: 'new' }]);
    expect(await newsOf(agent)).toMatchObject([{ kind: 'seller_request', isRead: true }]);

    await http().post(`${MINE}/${id}/replies`).set(owner.auth).send({ message: 'Hi' }).expect(201);
    expect(await unread(agent)).toBe(1);
    const { body } = await http().get(`${REQUESTS}/${id}/conversation`).set(agent.auth).expect(200);
    expect(body.data.isUnread).toBe(true);
    await answer(agent, id).expect(201);
    expect(await unread(agent)).toBe(0);
  });

  it('người không phụ trách không đánh dấu được', async () => {
    const { brokerageId, owner, id } = await setUp();
    const colleague = await createUser(app, { role: 'AGENT', brokerageId });
    await read(colleague, id).expect(404);
    await read(owner, id).expect(403);
    expect(await prisma.sellerRequestRead.count()).toBe(0);
  });
});

describe('căn nhà đang bán', () => {
  it('agent gắn nhà của mình thì chủ nhà xem được số liệu, bỏ gắn thì hết', async () => {
    const { brokerageId, agent, owner, id } = await setUp();
    const home = await createListing(app, { brokerageId, agentId: agent.id });
    await http().get(`${MINE}/${id}/report`).set(owner.auth).expect(404);
    await link(agent, id, home.id).expect(200);
    expect(await salesOf(owner)).toMatchObject([{ home: { id: home.id, status: 'active' } }]);
    await http().post(`/api/v1/listings/${home.id}/view`).set(anyone).expect(204);
    const { body } = await http().get(`${MINE}/${id}/report`).set(owner.auth).expect(200);
    expect(body.data).toMatchObject({ home: { id: home.id }, viewCount: 1, savedCount: 0 });
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'seller-request.listing' },
    });
    expect(log.meta).toEqual({
      changes: [{ field: 'home', from: null, to: home.addressLine }],
    });

    await link(agent, id, null).expect(200);
    await http().get(`${MINE}/${id}/report`).set(owner.auth).expect(404);
  });

  it('không gắn được nhà của agent khác hay công ty khác; quản lý gắn được nhà cả công ty', async () => {
    const { brokerageId, agent, id } = await setUp();
    const colleague = await createUser(app, { role: 'AGENT', brokerageId });
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    const other = await createBrokerage(app);
    const theirs = await createListing(app, { brokerageId, agentId: colleague.id });
    const foreign = await createListing(app, { brokerageId: other.id });
    await link(agent, id, theirs.id).expect(404);
    await link(agent, id, foreign.id).expect(404);
    await link(manager, id, foreign.id).expect(404);
    await link(manager, id, theirs.id).expect(200);
  });

  it('nhà đã gỡ thì coi như chưa đăng', async () => {
    const { brokerageId, agent, owner, id } = await setUp();
    const home = await createListing(app, { brokerageId, agentId: agent.id });
    await link(agent, id, home.id).expect(200);
    await prisma.listing.update({ where: { id: home.id }, data: { deletedAt: new Date() } });
    expect(await salesOf(owner)).toMatchObject([{ home: null }]);
    await http().get(`${MINE}/${id}/report`).set(owner.auth).expect(404);
  });
});

it('đếm lượt xem nhà theo ngày, không tính nhân viên, nhà đã gỡ và mã bịa', async () => {
  const { brokerageId, agent, owner } = await setUp();
  const home = await createListing(app, { brokerageId });
  const gone = await createListing(app, { brokerageId, deletedAt: new Date() });
  const view = (id: string, auth: Record<string, string>) =>
    http().post(`/api/v1/listings/${id}/view`).set(auth);
  await view(home.id, anyone).expect(204);
  await view(home.id, owner.auth).expect(204);
  await view(home.id, agent.auth).expect(204);
  await view(gone.id, anyone).expect(204);
  await view('made-up', anyone).expect(204);
  expect(await prisma.listingViewDay.findMany()).toMatchObject([{ listingId: home.id, count: 2 }]);
});
