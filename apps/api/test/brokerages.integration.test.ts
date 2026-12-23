import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const site = async () => (await http().get('/api/v1/brokerages/site').expect(200)).body as unknown;

describe('GET /brokerages/site', () => {
  it('trả công ty duy nhất, không lộ id', async () => {
    const { name } = await createBrokerage(app);
    expect(await site()).toEqual({ data: { name, licenseNumber: null, licenseState: null } });
  });

  it('chưa có công ty, hoặc có nhiều mà chưa cấu hình, thì trả null chứ không đoán', async () => {
    expect(await site()).toEqual({ data: null });
    await createBrokerage(app);
    await createBrokerage(app);
    expect(await site()).toEqual({ data: null });
  });
});

describe('thông tin công ty của quản lý', () => {
  const URL = '/api/v1/brokerages/mine';
  const INPUT = { name: 'Oak Realty', licenseNumber: 'L-1', licenseState: 'tx' };
  const save = (user: Awaited<ReturnType<typeof createUser>>, input: object = INPUT) =>
    http().put(URL).set(user.auth).send(input);

  it('khách 401; người mua, agent, ADMIN và quản lý chưa có công ty 403', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    await http().get(URL).expect(401);
    await http().put(URL).send(INPUT).expect(401);
    for (const user of [
      await createUser(app),
      await createUser(app, { role: 'AGENT', brokerageId }),
      await createUser(app, { role: 'ADMIN' }),
      await createUser(app, { role: 'BROKER_ADMIN' }),
    ]) {
      await http().get(URL).set(user.auth).expect(403);
      await save(user).expect(403);
    }
  });

  it('chỉ đổi công ty mình và nhà mang tên công ty mình, có AuditLog', async () => {
    const a = await createBrokerage(app);
    const b = await createBrokerage(app);
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: a.id });
    const own = await createListing(app, { brokerageId: a.id, listingBrokerageName: a.name });
    const other = await createListing(app, { brokerageId: a.id, listingBrokerageName: 'Elm Co' });
    const theirs = await createListing(app, { brokerageId: b.id, listingBrokerageName: b.name });

    const { body } = await save(manager, { ...INPUT, id: b.id }).expect(200);
    const saved = {
      name: 'Oak Realty',
      licenseNumber: 'L-1',
      licenseState: 'TX',
      autoAssign: false,
    };
    expect(body.data).toEqual(saved);
    expect((await http().get(URL).set(manager.auth).expect(200)).body.data).toEqual(saved);
    expect(await prisma.brokerage.findUnique({ where: { id: b.id } })).toMatchObject({
      name: b.name,
    });
    const nameOf = async (id: string) =>
      (await prisma.listing.findUniqueOrThrow({ where: { id } })).listingBrokerageName;
    expect(await nameOf(own.id)).toBe('Oak Realty');
    expect(await nameOf(other.id)).toBe('Elm Co');
    expect(await nameOf(theirs.id)).toBe(b.name);

    // Lưu mà không đổi gì thì không ghi thêm.
    await save(manager).expect(200);
    const logs = await prisma.auditLog.findMany({ where: { action: 'brokerage.update' } });
    expect(logs).toMatchObject([
      {
        brokerageId: a.id,
        meta: {
          changes: [
            { field: 'name', from: a.name, to: 'Oak Realty' },
            { field: 'licenseNumber', from: null, to: 'L-1' },
            { field: 'licenseState', from: null, to: 'TX' },
          ],
        },
      },
    ]);
  });

  it('số giấy phép và bang phải đi cùng nhau, hoặc cùng trống', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    await save(manager, { ...INPUT, name: ' ' }).expect(400);
    await save(manager, { ...INPUT, licenseState: '' }).expect(400);
    await save(manager, { ...INPUT, licenseNumber: '' }).expect(400);
    const { body } = await save(manager, { name: 'Oak', licenseNumber: '', licenseState: '' });
    expect(body.data).toMatchObject({ name: 'Oak', licenseNumber: null, licenseState: null });
  });

  it('bật tự giao khách có ghi lại, không gửi thì giữ nguyên, và không lộ ra trang công khai', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
    await save(manager).expect(200);
    await save(manager, { ...INPUT, autoAssign: true }).expect(200);
    expect((await save(manager).expect(200)).body.data).toMatchObject({ autoAssign: true });
    const [log] = await prisma.auditLog.findMany({
      where: { action: 'brokerage.update' },
      orderBy: { createdAt: 'desc' },
    });
    expect(log?.meta).toEqual({ changes: [{ field: 'autoAssign', from: 'off', to: 'on' }] });
    const { body } = await http().get('/api/v1/brokerages/site').expect(200);
    expect(body.data).not.toHaveProperty('autoAssign');
  });
});

describe('GET /brokerages/sizes', () => {
  const URL = '/api/v1/brokerages/sizes';

  it('khách 401, mọi vai trò khác ADMIN 403', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    await http().get(URL).expect(401);
    for (const role of ['BUYER', 'AGENT', 'BROKER_ADMIN'] as const) {
      const { auth } = await createUser(app, { role, ...(role !== 'BUYER' && { brokerageId }) });
      await http().get(URL).set(auth).expect(403);
    }
  });

  it('nhiều nhà đang bán đứng đầu, chia trang, tìm theo tên với ký tự đặc biệt', async () => {
    const { auth } = await createUser(app, { role: 'ADMIN' });
    const [a, b, c] = [
      await createBrokerage(app),
      await createBrokerage(app),
      await createBrokerage(app),
    ];
    await prisma.brokerage.update({ where: { id: a.id }, data: { name: '100% Homes' } });
    await createListing(app, { brokerageId: c.id });
    await createListing(app, { brokerageId: b.id, status: 'sold' });
    await createListing(app, { brokerageId: b.id, source: 'mls-demo', externalId: '1' });
    await createUser(app, { role: 'AGENT', brokerageId: c.id });
    const read = async (query: object) =>
      (await http().get(URL).query(query).set(auth).expect(200)).body as {
        data: { id: string }[];
        meta: object;
      };

    const first = await read({ limit: 2 });
    expect(first.data[0]).toEqual({ id: c.id, name: c.name, staff: 1, homesForSale: 1 });
    expect(first.meta).toEqual({ page: 1, limit: 2, total: 3 });
    const second = await read({ limit: 2, page: 2 });
    expect([...first.data, ...second.data].map(({ id }) => id).sort()).toEqual(
      [a.id, b.id, c.id].sort(),
    );
    expect((await read({ text: '%' })).data.map(({ id }) => id)).toEqual([a.id]);
    expect((await read({ text: 'nobody' })).data).toEqual([]);
  });
});
