import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser, freshIp } from './support/factories';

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

const URL = '/api/v1/seller-requests';
const input = {
  address: '12 Main St, San Jose, CA',
  phone: '(408) 555-0100',
  contactConsent: true,
  consentText: 'I agree to be contacted.',
};
const send = (body: object, ip = freshIp()) => http().post(URL).set(ip).send(body);

describe('gửi yêu cầu bán nhà', () => {
  it('khách gửi được, lưu cho công ty của trang kèm bằng chứng do server ghi', async () => {
    const [ip, brokerage] = [freshIp(), await createBrokerage(app)];
    const forged = { consentIp: '1.2.3.4', brokerageId: 'other', consentAt: '2000-01-01' };
    await send({ ...input, ...forged }, ip).expect(202);

    const saved = await prisma.sellerRequest.findFirstOrThrow();
    expect(saved).toMatchObject({
      brokerageId: brokerage.id,
      address: input.address,
      phone: '+14085550100',
      consentText: input.consentText,
      consentIp: ip['x-forwarded-for'],
    });
    expect(Date.now() - saved.consentAt.getTime()).toBeLessThan(60_000);
  });

  it('gửi lại cùng địa chỉ vẫn nhận kết quả giống hệt', async () => {
    await createBrokerage(app);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { body } = await send(input).expect(202);
      expect(body).toEqual({ data: { id: expect.any(String), isTracked: false } });
    }
  });

  it.each([
    ['chưa đồng ý', { contactConsent: false }],
    ['thiếu câu đồng ý', { consentText: '' }],
    ['số điện thoại sai', { phone: '123' }],
    ['thiếu địa chỉ', { address: ' ' }],
  ])('%s thì trả 400 và không lưu', async (_case, change) => {
    await createBrokerage(app);
    await send({ ...input, ...change }).expect(400);
    expect(await prisma.sellerRequest.count()).toBe(0);
  });

  it('không xác định được công ty thì trả 503, không nhận rồi bỏ quên', async () => {
    await createBrokerage(app);
    await createBrokerage(app);
    const { body } = await send(input).expect(503);
    expect(body.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(await prisma.sellerRequest.count()).toBe(0);
  });

  it('gửi quá nhiều từ một IP trả 429', async () => {
    await createBrokerage(app);
    const ip = freshIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt += 1) statuses.push((await send(input, ip)).status);
    expect(statuses).toEqual([202, 202, 202, 429]);
  });
});

describe('đọc yêu cầu bán nhà', () => {
  it('khách nhận 401, người mua nhận 403', async () => {
    const buyer = await createUser(app);
    await http().get(URL).expect(401);
    await http().get(URL).set(buyer.auth).expect(403);
  });

  it('người của công ty B không đọc được yêu cầu của công ty A', async () => {
    const [a, b] = [await createBrokerage(app), await createBrokerage(app)];
    await prisma.sellerRequest.create({
      data: {
        brokerageId: a.id,
        address: input.address,
        phone: '+14085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '10.0.0.1',
      },
    });
    const count = async (brokerageId: string | null, role: 'AGENT' | 'BROKER_ADMIN') => {
      const user = await createUser(app, { role, brokerageId });
      const { body } = await http().get(URL).set(user.auth).expect(200);
      return (body.data as unknown[]).length;
    };
    expect(await count(a.id, 'AGENT')).toBe(1);
    expect(await count(a.id, 'BROKER_ADMIN')).toBe(1);
    expect(await count(b.id, 'AGENT')).toBe(0);
    expect(await count(b.id, 'BROKER_ADMIN')).toBe(0);
    expect(await count(null, 'AGENT')).toBe(0);
  });

  it('mỗi lần xem ghi AuditLog, không chứa dữ liệu cá nhân', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    await http().get(URL).set(agent.auth).expect(200);
    expect(await prisma.auditLog.findMany()).toEqual([
      expect.objectContaining({
        action: 'seller-request.list',
        actorId: agent.id,
        meta: { count: 0 },
      }),
    ]);
  });
});

describe('theo dõi yêu cầu bán nhà', () => {
  it('báo quản lý; không có quản lý thì báo agent; mail không có dữ liệu của chủ nhà', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const agent = await createUser(app, { role: 'AGENT', brokerageId });
    await send(input).expect(202);
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    await send(input).expect(202);
    expect(outbox.map(({ to }) => to)).toEqual([agent.email, manager.email]);
    const mail = JSON.stringify(outbox);
    expect(mail).toContain('/account/inbox?tab=sellers');
    expect(mail).not.toContain('12 Main St');
    expect(mail).not.toContain('555');
  });

  it('công ty mình đổi được trạng thái, công ty khác nhận 404', async () => {
    const [a, b] = [await createBrokerage(app), await createBrokerage(app)];
    const { id } = await prisma.sellerRequest.create({
      data: {
        brokerageId: a.id,
        address: input.address,
        phone: '+14085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '10.0.0.1',
      },
    });
    const patch = async (brokerageId: string | null) => {
      const { auth } = await createUser(app, { role: 'AGENT', brokerageId });
      return http().patch(`${URL}/${id}`).set(auth).send({ status: 'contacted' });
    };
    expect((await patch(b.id)).status).toBe(404);
    expect((await patch(null)).status).toBe(404);
    expect((await prisma.sellerRequest.findFirstOrThrow()).status).toBe('new');
    expect((await patch(a.id)).body.data).toEqual({
      status: 'contacted',
      note: '',
      remindOn: null,
    });

    const { auth } = await createUser(app, { role: 'AGENT', brokerageId: a.id });
    const { body } = await http().get(URL).query({ status: 'new' }).set(auth).expect(200);
    expect(body.data).toEqual([]);
    const count = async (agentId: string) =>
      (await http().get(URL).query({ agentId }).set(auth).expect(200)).body.data.length;
    expect(await count('none')).toBe(1);
    expect(await count('someone')).toBe(0);
  });
});

describe('tìm yêu cầu của chủ nhà', () => {
  it('theo địa chỉ hoặc số điện thoại, trong đúng phạm vi của người gọi', async () => {
    const [a, b] = [await createBrokerage(app), await createBrokerage(app)];
    const staff = (role: 'AGENT' | 'BROKER_ADMIN', brokerageId: string) =>
      createUser(app, { role, brokerageId });
    const managerA = await staff('BROKER_ADMIN', a.id);
    const owner = await staff('AGENT', a.id);
    const colleague = await staff('AGENT', a.id);
    await prisma.sellerRequest.create({
      data: {
        brokerageId: a.id,
        assignedAgentId: owner.id,
        address: '9 Oak Ave, Austin, TX',
        phone: '+15125550188',
        consentText: 'I agree.',
        consentAt: new Date(),
        consentIp: '10.0.0.1',
      },
    });
    const count = async (user: typeof owner, text: string) =>
      (
        await request(app.getHttpServer())
          .post('/api/v1/seller-requests/search')
          .set(user.auth)
          .send({ text })
          .expect(200)
      ).body.data.length;
    for (const text of ['austin oak', '(512) 555-0188']) {
      expect(await count(managerA, text)).toBe(1);
      expect(await count(owner, text)).toBe(1);
      expect(await count(colleague, text)).toBe(0);
      expect(await count(await staff('BROKER_ADMIN', b.id), text)).toBe(0);
    }
    expect(await count(managerA, 'elm')).toBe(0);
  });
});
