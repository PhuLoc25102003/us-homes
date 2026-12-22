import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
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
