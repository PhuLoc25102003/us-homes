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

const leadFor = (listingId: string) => ({
  listingId,
  name: 'Jane Buyer',
  email: 'jane@example.com',
  message: 'Is it still available?',
});

const leadNames = async (auth: { cookie: string; origin: string }) => {
  const { body } = await http().get('/api/v1/leads').set(auth).expect(200);
  return (body.data as { name: string }[]).map((lead) => lead.name).sort();
};

describe('gửi lead', () => {
  it('khách gửi được, lead giao cho agent và công ty của listing', async () => {
    const brokerage = await createBrokerage(app);
    const agent = await createUser(app, { role: 'AGENT', brokerageId: brokerage.id });
    const listing = await createListing(app, { agentId: agent.id, brokerageId: brokerage.id });

    await http().post('/api/v1/leads').set(freshIp()).send(leadFor(listing.id)).expect(202);

    expect(await prisma.lead.findFirstOrThrow()).toMatchObject({
      assignedAgentId: agent.id,
      brokerageId: brokerage.id,
      consentAt: null,
    });
  });

  it('TCPA: có số điện thoại mà chưa đồng ý thì trả 400 và không lưu', async () => {
    const listing = await createListing(app);
    await http()
      .post('/api/v1/leads')
      .set(freshIp())
      .send({ ...leadFor(listing.id), phone: '(408) 555-0100' })
      .expect(400);
    expect(await prisma.lead.count()).toBe(0);
  });

  it('TCPA: đồng ý thì lưu nguyên văn, thời điểm và IP do server ghi', async () => {
    const listing = await createListing(app);
    const ip = freshIp();
    await http()
      .post('/api/v1/leads')
      .set(ip)
      .send({
        ...leadFor(listing.id),
        phone: '(408) 555-0100',
        contactConsent: true,
        consentText: 'I agree to be contacted.',
        consentIp: '1.2.3.4',
      })
      .expect(202);

    expect(await prisma.lead.findFirstOrThrow()).toMatchObject({
      phone: '+14085550100',
      consentText: 'I agree to be contacted.',
      consentAt: expect.any(Date),
      consentIp: ip['x-forwarded-for'],
    });
  });

  it('gửi quá nhiều từ một IP trả 429', async () => {
    const listing = await createListing(app);
    const ip = freshIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await http().post('/api/v1/leads').set(ip).send(leadFor(listing.id));
      statuses.push(response.status);
    }
    expect(statuses).toEqual([202, 202, 202, 429]);
  });
});

describe('hẹn xem nhà', () => {
  const send = async (tour: object) => {
    const listing = await createListing(app);
    return http()
      .post('/api/v1/leads')
      .set(freshIp())
      .send({ ...leadFor(listing.id), ...tour });
  };

  it('lưu đúng ngày và buổi, mail nói là hẹn xem nhà', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const listing = await createListing(app, { agentId: agent.id });
    const tourDate = isoDay(3);
    await http()
      .post('/api/v1/leads')
      .set(freshIp())
      .send({ ...leadFor(listing.id), tourDate, tourPart: 'evening' })
      .expect(202);
    const { body } = await http().get('/api/v1/leads').set(agent.auth).expect(200);
    expect(body.data[0]).toMatchObject({ tourDate, tourPart: 'evening' });
    expect(outbox[0]?.subject).toContain('Visit request');
  });

  it.each([
    ['thiếu buổi', { tourDate: isoDay(3) }],
    ['thiếu ngày', { tourPart: 'morning' }],
    ['ngày đã qua', { tourDate: isoDay(-3), tourPart: 'morning' }],
    ['quá xa', { tourDate: isoDay(60), tourPart: 'morning' }],
    ['ngày không có thật', { tourDate: '2027-02-30', tourPart: 'morning' }],
    ['buổi lạ', { tourDate: isoDay(3), tourPart: 'night' }],
  ])('%s thì trả 400', async (_case, tour) => {
    expect((await send(tour)).status).toBe(400);
    expect(await prisma.lead.count()).toBe(0);
  });
});

describe('đọc lead', () => {
  it('khách nhận 401, người mua nhận 403', async () => {
    const buyer = await createUser(app);
    await http().get('/api/v1/leads').expect(401);
    await http().get('/api/v1/leads').set(buyer.auth).expect(403);
  });

  it('agent chỉ thấy lead của mình, quản lý chỉ thấy lead của công ty mình', async () => {
    const [one, two] = [await createBrokerage(app), await createBrokerage(app)];
    const a = await createUser(app, { role: 'AGENT', brokerageId: one.id });
    const b = await createUser(app, { role: 'AGENT', brokerageId: one.id });
    const c = await createUser(app, { role: 'AGENT', brokerageId: two.id });
    const adminOne = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: one.id });
    for (const [name, agent] of [
      ['A', a],
      ['B', b],
      ['C', c],
    ] as const) {
      const owner = { brokerageId: agent.brokerageId };
      const listing = await createListing(app, { ...owner, agentId: agent.id });
      await prisma.lead.create({
        data: { ...leadFor(listing.id), ...owner, name, assignedAgentId: agent.id },
      });
    }

    expect(await leadNames(a.auth)).toEqual(['A']);
    expect(await leadNames(c.auth)).toEqual(['C']);
    expect(await leadNames(adminOne.auth)).toEqual(['A', 'B']);
  });

  it('kèm địa chỉ nhà, báo nhà đã gỡ, cursor đi hết danh sách', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const listing = await createListing(app, { deletedAt: new Date() });
    const createdAt = new Date('2026-01-01');
    for (const name of ['1', '2', '3']) {
      await prisma.lead.create({
        data: { ...leadFor(listing.id), name, createdAt, assignedAgentId: agent.id },
      });
    }
    const page = async (cursor?: string) =>
      (await http().get('/api/v1/leads').query({ limit: 2, cursor }).set(agent.auth).expect(200))
        .body;
    const first = await page();
    const second = await page(first.meta.nextCursor);
    expect(first.data[0].listing).toEqual({
      id: listing.id,
      addressLine: listing.addressLine,
      city: 'San Jose',
      state: 'CA',
      postalCode: '95112',
      isRemoved: true,
    });
    const names = [...first.data, ...second.data].map((lead: { name: string }) => lead.name);
    expect(names.sort()).toEqual(['1', '2', '3']);
    expect(second.meta.nextCursor).toBeNull();
  });

  it('mỗi lần xem ghi AuditLog, không chứa dữ liệu cá nhân', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    await leadNames(agent.auth);
    const logs = await prisma.auditLog.findMany();
    expect(logs).toEqual([
      expect.objectContaining({ action: 'lead.list', actorId: agent.id, meta: { count: 0 } }),
    ]);
  });
});

describe('báo nhân viên có khách', () => {
  const send = (listingId: string) =>
    http().post('/api/v1/leads').set(freshIp()).send(leadFor(listingId)).expect(202);

  it('báo agent phụ trách, mail không có dữ liệu của khách', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const agent = await createUser(app, { role: 'AGENT', brokerageId });
    await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    const listing = await createListing(app, { agentId: agent.id, brokerageId });
    await send(listing.id);

    expect(outbox.map(({ to }) => to)).toEqual([agent.email]);
    const mail = JSON.stringify(outbox);
    expect(mail).toContain(listing.addressLine);
    expect(mail).toContain('/account/inbox');
    for (const secret of ['Jane', 'jane@example.com', 'still available']) {
      expect(mail).not.toContain(secret);
    }
  });

  it('agent đã khoá hoặc nhà không có agent thì báo quản lý của đúng công ty', async () => {
    const [one, two] = [await createBrokerage(app), await createBrokerage(app)];
    const locked = await createUser(app, {
      role: 'AGENT',
      brokerageId: one.id,
      lockedAt: new Date(),
    });
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: one.id });
    await createUser(app, { role: 'BROKER_ADMIN', brokerageId: two.id });
    await send((await createListing(app, { agentId: locked.id, brokerageId: one.id })).id);
    await send((await createListing(app, { brokerageId: one.id })).id);
    expect(outbox.map(({ to }) => to)).toEqual([manager.email, manager.email]);
  });
});

describe('theo dõi lead', () => {
  const seed = async (brokerageId: string, assignedAgentId?: string) => {
    const listing = await createListing(app, { brokerageId, agentId: assignedAgentId ?? null });
    return prisma.lead.create({
      data: { ...leadFor(listing.id), brokerageId, assignedAgentId: assignedAgentId ?? null },
    });
  };
  const patch = (id: string, auth: Record<string, string>, body: object) =>
    http().patch(`/api/v1/leads/${id}`).set(auth).send(body);

  it('agent và quản lý đổi được trạng thái, ghi chú; nhật ký không chứa ghi chú', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const agent = await createUser(app, { role: 'AGENT', brokerageId });
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    const lead = await seed(brokerageId, agent.id);

    await patch(lead.id, agent.auth, { status: 'contacted' }).expect(200);
    const { body } = await patch(lead.id, manager.auth, { note: ' Call Monday ' }).expect(200);
    expect(body.data).toEqual({ status: 'contacted', note: 'Call Monday' });

    const logs = await prisma.auditLog.findMany({ where: { action: 'lead.update' } });
    expect(logs).toHaveLength(2);
    expect(logs[0]).toMatchObject({ entityId: lead.id });
    expect(JSON.stringify(logs)).not.toContain('Call Monday');
  });

  it('người ngoài phạm vi nhận 404, người mua 403, khách 401, và không gì thay đổi', async () => {
    const [one, two] = [await createBrokerage(app), await createBrokerage(app)];
    const owner = await createUser(app, { role: 'AGENT', brokerageId: one.id });
    const lead = await seed(one.id, owner.id);
    const others = [
      await createUser(app, { role: 'AGENT', brokerageId: one.id }),
      await createUser(app, { role: 'AGENT', brokerageId: two.id }),
      await createUser(app, { role: 'BROKER_ADMIN', brokerageId: two.id }),
    ];
    for (const { auth } of others) await patch(lead.id, auth, { status: 'closed' }).expect(404);
    await patch(lead.id, (await createUser(app)).auth, { status: 'closed' }).expect(403);
    await patch(lead.id, {}, { status: 'closed' }).expect(401);
    expect(await prisma.lead.findFirstOrThrow()).toMatchObject({ status: 'new', note: '' });
  });

  it.each([{}, { status: 'lost' }, { note: 'x'.repeat(1001) }])('từ chối %j', async (body) => {
    const agent = await createUser(app, { role: 'AGENT' });
    await patch('any', agent.auth, body).expect(400);
  });

  it('lọc theo trạng thái và đếm tin mới đúng phạm vi', async () => {
    const [one, two] = [await createBrokerage(app), await createBrokerage(app)];
    const agent = await createUser(app, { role: 'AGENT', brokerageId: one.id });
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: one.id });
    const done = await seed(one.id, agent.id);
    await patch(done.id, agent.auth, { status: 'closed' }).expect(200);
    const mine = await seed(one.id, agent.id);
    await seed(one.id);
    await seed(two.id);
    for (const brokerageId of [one.id, two.id]) {
      await prisma.sellerRequest.create({
        data: {
          brokerageId,
          address: '12 Main St',
          phone: '+14085550100',
          consentText: 'ok',
          consentAt: new Date(),
          consentIp: '10.0.0.1',
        },
      });
    }

    const { body } = await http()
      .get('/api/v1/leads')
      .query({ status: 'new' })
      .set(agent.auth)
      .expect(200);
    expect(body.data.map(({ id }: { id: string }) => id)).toEqual([mine.id]);

    const handledBy = async (agentId: string, auth: Record<string, string>) =>
      (await http().get('/api/v1/leads').query({ agentId }).set(auth).expect(200)).body.data.map(
        ({ id }: { id: string }) => id,
      );
    expect(await handledBy(agent.id, manager.auth)).toContain(mine.id);
    expect(await handledBy('none', manager.auth)).not.toContain(mine.id);
    // Lọc theo người khác không mở thêm tin cho agent, và quản lý công ty khác không thấy gì.
    expect(await handledBy('none', agent.auth)).toEqual([]);
    const outsider = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: two.id });
    expect(await handledBy(agent.id, outsider.auth)).toEqual([]);

    const counts = async (auth: Record<string, string>) =>
      (await http().get('/api/v1/leads/counts').set(auth).expect(200)).body.data;
    expect(await counts(agent.auth)).toEqual({ leads: 1, sellerRequests: 1 });
    expect(await counts(manager.auth)).toEqual({ leads: 2, sellerRequests: 1 });
    await http()
      .get('/api/v1/leads/counts')
      .set((await createUser(app)).auth)
      .expect(403);
  });
});
