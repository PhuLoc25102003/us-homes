import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type Auth = Record<string, string>;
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

/** Công ty A có khách Jane của agent `a`; `b` ở công ty khác, `colleague` cùng công ty. */
async function setUp() {
  const [first, second] = [await createBrokerage(app), await createBrokerage(app)];
  const a = await createUser(app, { role: 'AGENT', brokerageId: first.id });
  const colleague = await createUser(app, { role: 'AGENT', brokerageId: first.id });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: first.id });
  const b = await createUser(app, { role: 'AGENT', brokerageId: second.id });
  const buyer = await createUser(app);
  const home = () => createListing(app, { agentId: a.id, brokerageId: first.id });
  const listing = await home();
  const addLead = (data: { email?: string; phone?: string; assignedAgentId?: string }) =>
    prisma.lead.create({
      data: {
        listingId: listing.id,
        brokerageId: first.id,
        assignedAgentId: a.id,
        name: 'Jane Buyer',
        locale: 'vi',
        ...data,
      },
    });
  const lead = await addLead({ email: 'jane@example.com', phone: '+14085550123' });
  const foreign = await createListing(app, { agentId: b.id, brokerageId: second.id });
  return { a, b, buyer, colleague, manager, listing, home, foreign, lead, addLead };
}

const send = (id: string, auth: Auth, body: object) =>
  http().post(`/api/v1/leads/${id}/home-sets`).set(auth).send(body);
const open = (token: string) => http().post('/api/v1/homes-for-you').send({ token });
const say = (body: object) => http().post('/api/v1/homes-for-you/opinion').send(body);

describe('hồ sơ khách', () => {
  it('gom tin cùng email hoặc cùng số điện thoại, không lẫn khách khác', async () => {
    const { a, colleague, manager, lead, addLead } = await setUp();
    const byEmail = await addLead({ email: 'jane@example.com' });
    const byPhone = await addLead({ phone: '+14085550123' });
    const others = await addLead({ email: 'jane@example.com', assignedAgentId: colleague.id });
    await addLead({ email: 'someone@example.com' });
    await addLead({ phone: '+14085550999' });

    const list = async (auth: Auth) => {
      const { body } = await http()
        .get(`/api/v1/leads?sameClientAs=${lead.id}`)
        .set(auth)
        .expect(200);
      return (body.data as { id: string }[]).map(({ id }) => id).sort();
    };
    expect(await list(a.auth)).toEqual([lead.id, byEmail.id, byPhone.id].sort());
    expect(await list(manager.auth)).toEqual([lead.id, byEmail.id, byPhone.id, others.id].sort());
  });

  it('khách không có email và số điện thoại thì chỉ có chính tin đó', async () => {
    const { a, addLead } = await setUp();
    const bare = await addLead({});
    await addLead({});
    const { body } = await http()
      .get(`/api/v1/leads?sameClientAs=${bare.id}`)
      .set(a.auth)
      .expect(200);
    expect(body.data).toHaveLength(1);
  });

  it('agent khác, công ty khác và người mua không mở được; mỗi lần mở được ghi lại', async () => {
    const { a, b, buyer, colleague, manager, lead } = await setUp();
    const url = `/api/v1/leads/${lead.id}`;
    await http().get(url).expect(401);
    await http().get(url).set(buyer.auth).expect(403);
    for (const { auth } of [b, colleague]) {
      await http().get(url).set(auth).expect(404);
      await http().get(`${url}/home-sets`).set(auth).expect(404);
      await http().get(`/api/v1/leads?sameClientAs=${lead.id}`).set(auth).expect(404);
    }
    expect(await prisma.auditLog.count({ where: { action: 'lead.view' } })).toBe(0);
    const { body } = await http().get(url).set(a.auth).expect(200);
    expect(body.data).toMatchObject({ name: 'Jane Buyer', email: 'jane@example.com' });
    await http().get(url).set(manager.auth).expect(200);
    expect(await prisma.auditLog.count({ where: { action: 'lead.view', entityId: lead.id } })).toBe(
      2,
    );
  });
});

describe('gửi khách một bộ nhà', () => {
  it('khách mở bằng link, trả lời từng căn; agent thấy ngay và nhận đúng một mail', async () => {
    const { a, lead, home, addLead } = await setUp();
    const homes = [await home(), await home()];
    const listingIds = homes.map(({ id }) => id);
    const { body } = await send(lead.id, a.auth, { listingIds, message: 'Have a look' }).expect(
      201,
    );
    const { token, emailed } = body.data as { token: string; emailed: boolean };
    expect(emailed).toBe(true);
    expect(outbox[0]).toMatchObject({ to: 'jane@example.com' });
    expect(outbox[0]?.text).toContain(`/vi/homes-for-you?token=${token}`);
    expect(outbox[0]?.text).toContain('Have a look');
    expect(JSON.stringify(await prisma.homeSet.findMany())).not.toContain(token);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).status).toBe(
      'contacted',
    );

    const offer = await open(token).expect(200);
    expect(offer.body.data.message).toBe('Have a look');
    expect((offer.body.data.homes as { id: string }[]).map(({ id }) => id)).toEqual(listingIds);
    expect(JSON.stringify(offer.body)).not.toMatch(/jane|4085550123/i);

    await say({ token, listingId: listingIds[0], opinion: 'passed' }).expect(204);
    await say({ token, listingId: listingIds[0], opinion: 'liked' }).expect(204);
    await say({ token, listingId: listingIds[1], opinion: 'passed' }).expect(204);
    const toAgent = outbox.slice(1);
    expect(toAgent).toHaveLength(1);
    expect(toAgent[0]?.text).toContain(`/account/inbox/${lead.id}`);
    expect(JSON.stringify(toAgent)).not.toMatch(/jane/i);

    // Xem từ một tin khác của cùng khách cũng thấy.
    const other = await addLead({ email: 'jane@example.com' });
    const sets = await http().get(`/api/v1/leads/${other.id}/home-sets`).set(a.auth).expect(200);
    expect(sets.body.data).toHaveLength(1);
    expect(sets.body.data[0].openedAt).not.toBeNull();
    expect(
      (sets.body.data[0].homes as { opinion: string }[]).map(({ opinion }) => opinion),
    ).toEqual(['liked', 'passed']);
    expect(JSON.stringify(sets.body)).not.toContain('tokenHash');
    expect(await prisma.auditLog.count({ where: { action: 'lead.homes' } })).toBe(1);

    await say({ token, listingId: listingIds[0], opinion: null }).expect(204);
    const again = await open(token).expect(200);
    expect(again.body.data.homes[0].opinion).toBeNull();
  });

  it('chỉ gửi được nhà đang bán của công ty mình, cho khách của mình', async () => {
    const { a, b, buyer, colleague, lead, listing, foreign, home } = await setUp();
    const listingIds = [listing.id];
    await http().post(`/api/v1/leads/${lead.id}/home-sets`).send({ listingIds }).expect(401);
    await send(lead.id, buyer.auth, { listingIds }).expect(403);
    await send(lead.id, colleague.auth, { listingIds }).expect(404);
    await send(lead.id, b.auth, { listingIds: [foreign.id] }).expect(404);
    await send(lead.id, a.auth, { listingIds: [listing.id, foreign.id] }).expect(404);
    const sold = await home();
    await prisma.listing.update({ where: { id: sold.id }, data: { status: 'sold' } });
    await send(lead.id, a.auth, { listingIds: [sold.id] }).expect(404);
    for (const bad of [
      [],
      [listing.id, listing.id],
      Array.from({ length: 11 }, (_, i) => `${i}`),
    ]) {
      await send(lead.id, a.auth, { listingIds: bad }).expect(400);
    }
    expect(await prisma.homeSet.count()).toBe(0);
    expect(outbox).toHaveLength(0);
  });

  it('khách đã đăng nhập thấy nhà trong tin nhắn và trả lời được, người khác thì không', async () => {
    const { a, buyer, lead, home } = await setUp();
    const stranger = await createUser(app, {});
    await prisma.lead.update({ where: { id: lead.id }, data: { senderId: buyer.id } });
    const listingIds = [(await home()).id, (await home()).id];
    await send(lead.id, a.auth, { listingIds, message: 'Have a look' }).expect(201);
    // Link hết hạn cũng không sao: khách đã đăng nhập.
    await prisma.homeSet.updateMany({ data: { expiresAt: new Date(0) } });

    const url = `/api/v1/users/me/messages/${lead.id}/homes`;
    const mail = await http().get('/api/v1/users/me/messages').set(buyer.auth).expect(200);
    expect(mail.body.data[0]).toMatchObject({ lastHomes: { count: 2 } });
    expect(mail.body.data[0].agentName).toEqual(expect.any(String));
    const { body } = await http().get(url).set(buyer.auth).expect(200);
    expect(body.data).toMatchObject([
      { message: 'Have a look', homes: listingIds.map((id) => ({ id, opinion: null })) },
    ]);
    const answerUrl = `${url}/${body.data[0].id}/opinion`;
    const like = { listingId: listingIds[1], opinion: 'liked' };

    await http().get(url).expect(401);
    await http().get(url).set(stranger.auth).expect(404);
    await http().put(answerUrl).set(stranger.auth).send(like).expect(400);
    outbox.length = 0;
    await http().put(answerUrl).set(buyer.auth).send(like).expect(204);
    await http()
      .put(answerUrl)
      .set(buyer.auth)
      .send({ ...like, opinion: 'passed' })
      .expect(204);
    await http().put(answerUrl).set(buyer.auth).send(like).expect(204);
    expect(outbox).toHaveLength(1);

    const sets = await http().get(`/api/v1/leads/${lead.id}/home-sets`).set(a.auth).expect(200);
    expect(sets.body.data[0].openedAt).not.toBeNull();
    expect(sets.body.data[0].homes[1].opinion).toBe('liked');
    const bell = await http().get('/api/v1/notifications').set(buyer.auth).expect(200);
    expect(bell.body.data).toMatchObject([{ kind: 'homes_sent', leadId: lead.id, count: 2 }]);
  });

  it('link hết hạn, tin đã đóng hay nhà đã gỡ thì không dùng được', async () => {
    const { a, lead, listing, foreign, home } = await setUp();
    const removed = await home();
    const listingIds = [listing.id, removed.id];
    const { token } = (await send(lead.id, a.auth, { listingIds }).expect(201)).body.data as {
      token: string;
    };
    const like = { token, listingId: listing.id, opinion: 'liked' };
    await open('nope').expect(400);
    await say({ ...like, token: 'nope' }).expect(400);
    await say({ ...like, listingId: foreign.id }).expect(400);

    await prisma.listing.update({ where: { id: removed.id }, data: { deletedAt: new Date() } });
    expect((await open(token).expect(200)).body.data.homes).toHaveLength(1);
    await say({ ...like, listingId: removed.id }).expect(400);

    await prisma.lead.update({ where: { id: lead.id }, data: { status: 'closed' } });
    await open(token).expect(400);
    await say(like).expect(400);
    await prisma.lead.update({ where: { id: lead.id }, data: { status: 'contacted' } });
    await prisma.homeSet.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await open(token).expect(400);
    await say(like).expect(400);
    expect(outbox).toHaveLength(1);
  });

  it('khách chỉ có số điện thoại thì không gửi mail, agent tự gửi link', async () => {
    const { a, listing, addLead } = await setUp();
    const caller = await addLead({ phone: '+14085550777' });
    const { body } = await send(caller.id, a.auth, { listingIds: [listing.id] }).expect(201);
    expect(body.data.emailed).toBe(false);
    expect(outbox).toHaveLength(0);
    await open(body.data.token as string).expect(200);
  });
});
