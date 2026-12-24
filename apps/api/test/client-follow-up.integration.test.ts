import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { isoDay } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser, freshIp } from './support/factories';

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

/** Hai công ty, công ty A có một khách của agent `a`. */
async function setUp() {
  const [first, second] = [await createBrokerage(app), await createBrokerage(app)];
  const a = await createUser(app, { role: 'AGENT', brokerageId: first.id });
  const colleague = await createUser(app, { role: 'AGENT', brokerageId: first.id });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: first.id });
  const b = await createUser(app, { role: 'AGENT', brokerageId: second.id });
  const buyer = await createUser(app);
  const listing = await createListing(app, { agentId: a.id, brokerageId: first.id });
  const lead = await prisma.lead.create({
    data: {
      listingId: listing.id,
      brokerageId: first.id,
      assignedAgentId: a.id,
      name: 'Jane Buyer',
      email: 'jane@example.com',
      locale: 'vi',
    },
  });
  return { a, b, buyer, colleague, manager, listing, lead };
}

const tomorrow = { date: isoDay(2), time: '14:30', timeZone: 'America/Los_Angeles' };

describe('chốt giờ xem nhà', () => {
  const setTour = (id: string, auth: Auth, body: object = tomorrow) =>
    http().put(`/api/v1/leads/${id}/tour`).set(auth).send(body);
  const reply = (body: object) => http().post('/api/v1/visit/reply').set(freshIp()).send(body);

  it('khách nhận mail theo ngôn ngữ của mình, đồng ý bằng link, agent được báo', async () => {
    const { a, lead } = await setUp();
    const { body } = await setTour(lead.id, a.auth).expect(200);
    const { token, emailed } = body.data as { token: string; emailed: boolean };
    expect(emailed).toBe(true);
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({ to: 'jane@example.com' });
    expect(outbox[0]?.subject).toMatch(/^Lịch xem nhà/);
    expect(outbox[0]?.text).toContain(`/vi/visit?token=${token}`);

    const saved = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(saved).toMatchObject({ status: 'contacted', tourPart: 'afternoon' });
    expect(saved.firstRepliedAt).not.toBeNull();
    expect(JSON.stringify(saved)).not.toContain(token);

    const opened = await http().post('/api/v1/visit').send({ token }).expect(200);
    expect(opened.body.data).toMatchObject({ reply: 'waiting', timeZone: 'America/Los_Angeles' });
    expect(JSON.stringify(opened.body)).not.toMatch(/jane/i);

    await reply({ token, reply: 'accepted' }).expect(200);
    await reply({ token, reply: 'accepted' }).expect(200);
    const toAgent = outbox.slice(1);
    expect(toAgent).toHaveLength(1);
    expect(toAgent[0]?.subject).toMatch(/^Visit confirmed/);
    expect(JSON.stringify(toAgent)).not.toMatch(/jane/i);

    const inbox = await http().get('/api/v1/leads').set(a.auth).expect(200);
    expect(inbox.body.data[0].tour).toMatchObject({ reply: 'accepted' });
    expect(JSON.stringify(inbox.body)).not.toContain('tourTokenHash');
  });

  it('khách xin giờ khác kèm lời nhắn; đổi giờ thì link cũ hết chạy và chờ trả lời lại', async () => {
    const { a, lead } = await setUp();
    const first = (await setTour(lead.id, a.auth).expect(200)).body.data.token as string;
    await reply({ token: first, reply: 'declined', note: 'After 5 pm?' }).expect(200);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      tourReply: 'declined',
      tourReplyNote: 'After 5 pm?',
    });

    const second = (await setTour(lead.id, a.auth, { ...tomorrow, time: '17:30' }).expect(200)).body
      .data.token as string;
    await reply({ token: first, reply: 'accepted' }).expect(400);
    const opened = await http().post('/api/v1/visit').send({ token: second }).expect(200);
    expect(opened.body.data).toMatchObject({ reply: 'waiting', replyNote: '' });
  });

  it('link hết chạy khi buổi hẹn đã qua, tin đã đóng hoặc nhà đã gỡ', async () => {
    const { a, lead, listing } = await setUp();
    const { token } = (await setTour(lead.id, a.auth).expect(200)).body.data as { token: string };
    const open = () => http().post('/api/v1/visit').send({ token });
    const { tourStartsAt } = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    const change = (data: object) => prisma.lead.update({ where: { id: lead.id }, data });

    await change({ tourStartsAt: new Date(Date.now() - 1000) });
    await open().expect(400);
    await change({ tourStartsAt, status: 'closed' });
    await open().expect(400);
    await change({ status: 'contacted' });
    await open().expect(200);
    await prisma.listing.update({ where: { id: listing.id }, data: { deletedAt: new Date() } });
    await open().expect(400);
  });

  it('giờ đã qua hoặc quá xa trả 422, giờ sai dạng trả 400, và không gì thay đổi', async () => {
    const { a, lead } = await setUp();
    await setTour(lead.id, a.auth, { ...tomorrow, date: isoDay(-2) }).expect(422);
    await setTour(lead.id, a.auth, { ...tomorrow, date: isoDay(120) }).expect(422);
    await setTour(lead.id, a.auth, { ...tomorrow, time: '25:00' }).expect(400);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      status: 'new',
      tourStartsAt: null,
    });
    expect(outbox).toHaveLength(0);
  });

  it('người ngoài phạm vi 404, người mua 403, khách 401; không ai chốt giờ được thay', async () => {
    const { b, buyer, colleague, manager, lead } = await setUp();
    await setTour(lead.id, b.auth).expect(404);
    await setTour(lead.id, colleague.auth).expect(404);
    await setTour(lead.id, buyer.auth).expect(403);
    await setTour(lead.id, {}).expect(401);
    expect(await prisma.lead.count({ where: { tourStartsAt: { not: null } } })).toBe(0);
    await setTour(lead.id, manager.auth).expect(200);
  });

  it('buổi hẹn trong cùng một buổi xếp theo giờ, chưa chốt giờ đứng sau; cursor đi hết', async () => {
    const { a, lead } = await setUp();
    const { id: _id, ...base } = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    const add = (name: string, hour: number | null) =>
      prisma.lead.create({
        data: {
          ...base,
          name,
          tourDate: new Date(isoDay(3)),
          tourPart: 'morning',
          tourStartsAt: hour ? new Date(`${isoDay(3)}T${hour}:00:00Z`) : null,
          tourTimeZone: hour ? 'America/New_York' : null,
        },
      });
    await add('none 1', null);
    await add('at 11', 16);
    await add('at 9', 14);
    await add('at 11 too', 16);
    await add('none 2', null);

    const names: string[] = [];
    let cursor: string | undefined;
    do {
      const { body } = await http()
        .get('/api/v1/leads/tours')
        .query({ limit: 1, ...(cursor && { cursor }) })
        .set(a.auth)
        .expect(200);
      names.push(...(body.data as { name: string }[]).map(({ name }) => name));
      cursor = (body.meta.nextCursor as string | null) ?? undefined;
    } while (cursor);
    expect(names).toEqual(['at 9', 'at 11', 'at 11 too', 'none 1', 'none 2']);
  });
});

describe('nhắc gọi lại', () => {
  it('khách tới ngày hoặc quá ngày mới hiện, tin đã đóng thì không; số đếm khớp', async () => {
    const { a, b, manager, lead } = await setUp();
    const patch = (body: object, auth: Auth = a.auth) =>
      http().patch(`/api/v1/leads/${lead.id}`).set(auth).send(body);
    const due = async (auth: Auth) => {
      const list = await http().get('/api/v1/leads?due=today').set(auth).expect(200);
      const counts = await http().get('/api/v1/leads/counts').set(auth).expect(200);
      expect(counts.body.data.dueLeads).toBe(list.body.data.length);
      return list.body.data.length as number;
    };

    const { body } = await patch({ remindOn: isoDay(5) }).expect(200);
    expect(body.data).toMatchObject({ remindOn: isoDay(5) });
    expect(await due(a.auth)).toBe(0);
    await patch({ remindOn: isoDay(-1) }).expect(200);
    expect([await due(a.auth), await due(manager.auth), await due(b.auth)]).toEqual([1, 1, 0]);
    // Đổi ghi chú không làm mất ngày nhắc.
    await patch({ note: 'Call after lunch' }).expect(200);
    expect(await due(a.auth)).toBe(1);
    await patch({ status: 'closed' }).expect(200);
    expect(await due(a.auth)).toBe(0);
    await patch({ status: 'contacted', remindOn: null }).expect(200);
    expect(await due(a.auth)).toBe(0);
    await patch({ remindOn: 'soon' }).expect(400);
    await patch({ remindOn: isoDay(-1) }, b.auth).expect(404);
  });

  it('chủ nhà cũng đặt được ngày gọi lại, công ty khác không thấy', async () => {
    const { a, b } = await setUp();
    const { id } = await prisma.sellerRequest.create({
      data: {
        brokerageId: (await prisma.user.findUniqueOrThrow({ where: { id: a.id } })).brokerageId!,
        address: '1 Main St, San Jose, CA',
        phone: '+14085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '127.0.0.1',
      },
    });
    const patch = (auth: Auth) =>
      http()
        .patch(`/api/v1/seller-requests/${id}`)
        .set(auth)
        .send({ remindOn: isoDay(-1) });
    await patch(b.auth).expect(404);
    await patch(a.auth).expect(200);
    const dueFor = async (auth: Auth) =>
      (await http().get('/api/v1/seller-requests?due=today').set(auth).expect(200)).body.data
        .length;
    expect([await dueFor(a.auth), await dueFor(b.auth)]).toEqual([1, 0]);
    const counts = await http().get('/api/v1/leads/counts').set(a.auth).expect(200);
    expect(counts.body.data.dueSellerRequests).toBe(1);
  });
});

describe('thêm khách bằng tay', () => {
  const add = (auth: Auth, body: object) =>
    http().post('/api/v1/leads/clients').set(auth).send(body);

  it('chỉ cần số điện thoại; tính là đã liên hệ, chưa đồng ý nhận tin nhắn', async () => {
    const { colleague, listing } = await setUp();
    await add(colleague.auth, {
      listingId: listing.id,
      name: 'Sam Caller',
      phone: '(408) 555-0111',
      note: 'Called about parking',
    }).expect(201);
    expect(await prisma.lead.findFirstOrThrow({ where: { name: 'Sam Caller' } })).toMatchObject({
      email: null,
      phone: '+14085550111',
      status: 'contacted',
      contactConsent: false,
      assignedAgentId: colleague.id,
      firstRepliedAt: null,
    });
    const { body } = await http().get('/api/v1/leads').set(colleague.auth).expect(200);
    expect(body.data[0]).toMatchObject({ name: 'Sam Caller', email: null, contactConsent: false });
    expect(await prisma.auditLog.count({ where: { action: 'lead.create' } })).toBe(1);
  });

  it('quản lý thêm thì giao cho người đứng tên nhà như tin mới và báo mail', async () => {
    const { a, manager, listing } = await setUp();
    const body = { listingId: listing.id, name: 'Sam', email: 'sam@example.com' };
    await add(manager.auth, body).expect(201);
    expect(await prisma.lead.findFirstOrThrow({ where: { name: 'Sam' } })).toMatchObject({
      assignedAgentId: a.id,
      status: 'new',
    });
    expect(outbox).toHaveLength(1);
    expect(JSON.stringify(outbox)).not.toContain('sam@example.com');
  });

  it('nhà của công ty khác 404, thiếu cách liên hệ 400, người mua 403, khách 401', async () => {
    const { b, a, buyer, listing } = await setUp();
    const body = { listingId: listing.id, name: 'Sam', phone: '4085550111' };
    await add(b.auth, body).expect(404);
    await add(a.auth, { listingId: listing.id, name: 'Sam' }).expect(400);
    await add(buyer.auth, body).expect(403);
    await add({}, body).expect(401);
    expect(await prisma.lead.count()).toBe(1);
  });
});
