import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

const webCache = { refresh: vi.fn() };
let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  app = await createTestApp({}, {}, { webCache });
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  webCache.refresh.mockReset().mockResolvedValue(undefined);
  await resetDatabase(prisma);
});
afterAll(() => app.close());

async function createCompany() {
  const { id: brokerageId, name } = await createBrokerage(app);
  return {
    brokerageId,
    name,
    manager: await createUser(app, { role: 'BROKER_ADMIN', brokerageId, emailVerified: true }),
    agent: await createUser(app, { role: 'AGENT', brokerageId, emailVerified: true }),
  };
}

const URL = '/api/v1/users';
const search = (user: User, body: object = {}) =>
  http().post(`${URL}/search`).set(user.auth).send(body);
const update = (user: User, id: string, body: object) =>
  http().patch(`${URL}/${id}`).set(user.auth).send(body);
const lock = (user: User, id: string, action = 'lock') =>
  http().post(`${URL}/${id}/${action}`).set(user.auth);
const find = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });
const createAdmin = () => createUser(app, { role: 'ADMIN' });

it('chỉ ADMIN vào được: khách 401, các vai trò khác 403', async () => {
  const { manager, agent } = await createCompany();
  const buyer = await createUser(app);
  await http().post(`${URL}/search`).send({}).expect(401);
  await http().get(`${URL}/${buyer.id}`).expect(401);
  await http().get('/api/v1/brokerages').expect(401);
  for (const user of [manager, agent, buyer]) {
    await search(user).expect(403);
    await http().get(`${URL}/${buyer.id}`).set(user.auth).expect(403);
    await update(user, buyer.id, { role: 'BUYER', brokerageId: null }).expect(403);
    await lock(user, buyer.id).expect(403);
    await lock(user, buyer.id, 'unlock').expect(403);
    await http().get('/api/v1/brokerages').set(user.auth).expect(403);
  }
});

describe('tìm và xem', () => {
  it('tìm theo tên hoặc email, lọc vai trò, có phân trang; nhật ký không có từ khoá', async () => {
    const admin = await createUser(app, { role: 'ADMIN', displayName: 'Zed' });
    await createUser(app, { displayName: 'Ann Lee', email: 'ann@example.com' });
    await createUser(app, { displayName: 'Bob', email: 'bob.lee@example.com', role: 'AGENT' });
    await createUser(app, { displayName: 'Gone Lee', deletedAt: new Date() });
    const names = async (body: object) =>
      (await search(admin, body).expect(200)).body.data.map(({ name }: { name: string }) => name);
    expect(await names({ text: 'LEE' })).toEqual(['Ann Lee', 'Bob']);
    expect(await names({ text: 'lee', role: 'AGENT' })).toEqual(['Bob']);
    const first = (await search(admin, { limit: 2 }).expect(200)).body;
    expect(first.data).toHaveLength(2);
    expect(await names({ limit: 2, page: 2 })).toEqual(['Zed']);
    expect(first.meta).toEqual({ page: 1, limit: 2, total: 3 });
    const logs = await prisma.auditLog.findMany({ where: { action: 'user.list' } });
    expect(logs).toHaveLength(4);
    expect(JSON.stringify(logs)).not.toMatch(/lee/i);
  });

  it('lọc theo công ty và tài khoản bị khoá', async () => {
    const admin = await createAdmin();
    const { brokerageId, manager, agent } = await createCompany();
    const buyer = await createUser(app);
    await lock(admin, buyer.id);
    const ids = async (body: object) =>
      (await search(admin, body).expect(200)).body.data.map(({ id }: { id: string }) => id);
    expect((await ids({ brokerageId })).sort()).toEqual([manager.id, agent.id].sort());
    expect(await ids({ isLocked: true })).toEqual([buyer.id]);
    expect(await ids({ isLocked: false })).not.toContain(buyer.id);
  });

  it('chi tiết có số nhà, đồng nghiệp, cách đăng nhập, không có mật khẩu; ghi AuditLog', async () => {
    const admin = await createAdmin();
    const { manager, agent, brokerageId, name } = await createCompany();
    await createListing(app, { agentId: agent.id, brokerageId });
    await createListing(app, { agentId: agent.id, brokerageId, deletedAt: new Date() });
    await prisma.account.create({
      data: {
        userId: agent.id,
        providerId: 'credential',
        accountId: agent.id,
        password: 'secret-hash',
      },
    });
    const { body, text } = await http().get(`${URL}/${agent.id}`).set(admin.auth).expect(200);
    expect(body.data).toMatchObject({
      role: 'AGENT',
      brokerageId,
      brokerageName: name,
      homeCount: 1,
      clientCount: 0,
      logins: ['password'],
      isLocked: false,
      canEdit: true,
    });
    expect(body.data.coworkers.map(({ id }: { id: string }) => id)).toEqual([manager.id]);
    expect(text).not.toContain('secret-hash');
    expect(await prisma.auditLog.count({ where: { action: 'user.view' } })).toBe(1);
    const self = await http().get(`${URL}/${admin.id}`).set(admin.auth).expect(200);
    expect(self.body.data.canEdit).toBe(false);
    await http().get(`${URL}/nope`).set(admin.auth).expect(404);
  });
});

describe('đổi vai trò và công ty', () => {
  it('đưa người mua vào công ty, ghi giá trị cũ và mới', async () => {
    const admin = await createAdmin();
    const { brokerageId, name } = await createCompany();
    const buyer = await createUser(app, { emailVerified: true });
    await update(admin, buyer.id, { role: 'AGENT', brokerageId }).expect(204);
    expect(await find(buyer.id)).toMatchObject({ role: 'AGENT', brokerageId });
    expect(await prisma.auditLog.findFirst({ where: { action: 'user.update' } })).toMatchObject({
      actorId: admin.id,
      entityId: buyer.id,
      brokerageId,
      meta: {
        changes: [
          { field: 'role', from: 'BUYER', to: 'AGENT' },
          { field: 'brokerage', from: null, to: name },
        ],
      },
    });
    await update(admin, buyer.id, { role: 'AGENT', brokerageId }).expect(204);
    expect(await prisma.auditLog.count({ where: { action: 'user.update' } })).toBe(1);
  });

  it('chuyển công ty: nhà ở lại công ty cũ, sang tên người nhận hoặc để trống', async () => {
    const admin = await createAdmin();
    const a = await createCompany();
    const b = await createCompany();
    const home = await createListing(app, { agentId: a.agent.id, brokerageId: a.brokerageId });
    const body = { role: 'AGENT', brokerageId: b.brokerageId };
    await update(admin, a.agent.id, { ...body, transferToId: b.manager.id }).expect(404);
    expect((await find(a.agent.id)).brokerageId).toBe(a.brokerageId);
    await update(admin, a.agent.id, { ...body, transferToId: a.manager.id }).expect(204);
    expect((await find(a.agent.id)).brokerageId).toBe(b.brokerageId);
    const stored = () => prisma.listing.findUniqueOrThrow({ where: { id: home.id } });
    expect(await stored()).toMatchObject({ agentId: a.manager.id, brokerageId: a.brokerageId });
    await update(admin, a.manager.id, { role: 'BUYER', brokerageId: null }).expect(204);
    expect(await stored()).toMatchObject({ agentId: null, brokerageId: a.brokerageId });
    await http().get('/api/v1/users/me').set(a.manager.auth).expect(401);
    expect(webCache.refresh).toHaveBeenCalledWith(['agents', 'listings']);
  });

  it('không phong ADMIN, không đụng tài khoản ADMIN, không trao quyền khi chưa xác minh email', async () => {
    const admin = await createAdmin();
    const other = await createAdmin();
    const { brokerageId } = await createCompany();
    const buyer = await createUser(app, { emailVerified: false });
    await update(admin, buyer.id, { role: 'ADMIN', brokerageId: null }).expect(400);
    await update(admin, buyer.id, { role: 'AGENT', brokerageId: null }).expect(400);
    await update(admin, buyer.id, { role: 'BUYER', brokerageId }).expect(400);
    await update(admin, buyer.id, { role: 'AGENT', brokerageId }).expect(409);
    await update(admin, buyer.id, { role: 'AGENT', brokerageId: 'nope' }).expect(409);
    for (const { id } of [admin, other]) {
      await update(admin, id, { role: 'BUYER', brokerageId: null }).expect(403);
      await lock(admin, id).expect(403);
    }
    expect(await prisma.user.count({ where: { role: 'ADMIN', lockedAt: null } })).toBe(2);
  });
});

it('khoá thì đăng xuất và rời trang agent, mở khoá thì vào lại được', async () => {
  const admin = await createAdmin();
  const { agent } = await createCompany();
  await prisma.agentProfile.create({ data: { userId: agent.id, isPublished: true } });
  await http().get(`/api/v1/agents/${agent.id}`).expect(200);
  await lock(admin, agent.id).expect(204);
  await lock(admin, agent.id).expect(204);
  await http().get('/api/v1/users/me').set(agent.auth).expect(401);
  await http().get(`/api/v1/agents/${agent.id}`).expect(404);
  await lock(admin, agent.id, 'unlock').expect(204);
  expect((await find(agent.id)).lockedAt).toBeNull();
  const logs = await prisma.auditLog.findMany({ where: { entityId: agent.id } });
  expect(logs.map(({ action }) => action).sort()).toEqual(['user.lock', 'user.unlock']);
  await lock(admin, 'nope').expect(404);
});
