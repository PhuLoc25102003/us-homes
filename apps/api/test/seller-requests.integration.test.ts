import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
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
      expect(body).toEqual({ data: { id: expect.any(String) } });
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
