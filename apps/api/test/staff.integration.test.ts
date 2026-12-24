import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountMailer } from '../src/common/auth/account-mailer';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const URL = '/api/v1/agents/staff';
const http = () => request(app.getHttpServer());
const list = (user: User, query = '') => http().get(`${URL}${query}`).set(user.auth);
const reset = (user: User, id: string) =>
  http().post(`${URL}/${id}/mfa/reset`).set(user.auth).send({ locale: 'es' });
const names = (response: request.Response) =>
  (response.body.data as { name: string }[]).map(({ name }) => name);

async function createCompany(name: string) {
  const { id: brokerageId } = await createBrokerage(app);
  const manager = await createUser(app, {
    role: 'BROKER_ADMIN',
    brokerageId,
    displayName: `${name} manager`,
  });
  const agent = await createUser(app, { role: 'AGENT', brokerageId, displayName: `${name} agent` });
  await prisma.twoFactor.create({
    data: { userId: agent.id, secret: 'x', backupCodes: 'x', verified: true },
  });
  return { brokerageId, manager, agent };
}
const isOn = async ({ id }: User) =>
  (await prisma.user.findUniqueOrThrow({ where: { id } })).mfaEnabled;

describe('danh sách nhân viên', () => {
  it('khách 401; người mua và agent 403; quản lý chưa bật hai lớp cũng 403', async () => {
    await http().get(URL).expect(401);
    const { agent, brokerageId } = await createCompany('A');
    await list(await createUser(app)).expect(403);
    await list(agent).expect(403);
    const unprotected = await createUser(app, {
      role: 'BROKER_ADMIN',
      brokerageId,
      mfaEnabled: false,
    });
    expect((await list(unprotected).expect(403)).body.error.code).toBe('MFA_REQUIRED');
  });

  it('quản lý chỉ thấy công ty mình, không thấy người mua, ADMIN hay người đã xoá', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    await createCompany('B');
    await createUser(app, { brokerageId });
    await createUser(app, { role: 'ADMIN', brokerageId });
    await createUser(app, { role: 'AGENT', brokerageId, deletedAt: new Date() });
    const { body } = await list(manager).expect(200);
    expect(body.data).toEqual([
      {
        id: agent.id,
        name: 'A agent',
        email: agent.email,
        role: 'AGENT',
        mfaEnabled: true,
        isLocked: false,
        awayFrom: null,
        awayUntil: null,
        isSelf: false,
      },
      {
        id: manager.id,
        name: 'A manager',
        email: manager.email,
        role: 'BROKER_ADMIN',
        mfaEnabled: true,
        isLocked: false,
        awayFrom: null,
        awayUntil: null,
        isSelf: true,
      },
    ]);
  });

  it('tìm theo tên và lọc vai trò, không vượt phạm vi của người gọi', async () => {
    const { manager, brokerageId } = await createCompany('A');
    await createCompany('B');
    await createUser(app, { brokerageId, displayName: 'A buyer' });
    expect(names(await list(manager, '?text=AGENT').expect(200))).toEqual(['A agent']);
    expect(names(await list(manager, '?role=BROKER_ADMIN').expect(200))).toEqual(['A manager']);
    expect(names(await list(manager, '?role=BUYER').expect(200))).toEqual([]);
    expect(names(await list(manager, '?text=B').expect(200))).toEqual([]);
  });

  it('quản lý chưa thuộc công ty nào thì không thấy ai', async () => {
    await createUser(app, { role: 'AGENT' });
    const { body } = await list(await createUser(app, { role: 'BROKER_ADMIN' })).expect(200);
    expect(body.data).toEqual([]);
  });

  it('ADMIN thấy mọi công ty, chia trang theo tên', async () => {
    await createCompany('A');
    await createCompany('B');
    const admin = await createUser(app, { role: 'ADMIN', displayName: 'Z admin' });
    const first = await list(admin, '?limit=3').expect(200);
    expect(names(first)).toEqual(['A agent', 'A manager', 'B agent']);
    const rest = await list(admin, `?limit=3&cursor=${first.body.meta.nextCursor}`).expect(200);
    expect(names(rest)).toEqual(['B manager', 'Z admin']);
    expect(rest.body.meta.nextCursor).toBeNull();
  });
});

describe('gỡ xác thực hai lớp', () => {
  it('gỡ xong người đó bị đăng xuất, nhận mail, có AuditLog; gọi lại không gửi thêm', async () => {
    const { manager, agent } = await createCompany('A');
    const send = vi.spyOn(app.get(AccountMailer), 'sendAccountMail').mockReturnValue(undefined);
    await reset(manager, agent.id).expect(204);
    await reset(manager, agent.id).expect(204);

    expect(await isOn(agent)).toBe(false);
    expect(await prisma.twoFactor.count({ where: { userId: agent.id } })).toBe(0);
    await http().get('/api/v1/users/me').set(agent.auth).expect(401);
    await http().get('/api/v1/users/me').set(manager.auth).expect(200);
    expect(send.mock.calls).toEqual([
      ['mfaRemoved', agent.email, 'es', expect.stringMatching(/\/es\/login$/)],
    ]);
    expect(await prisma.auditLog.findMany({ where: { action: 'mfa.reset' } })).toMatchObject([
      { actorId: manager.id, entityId: agent.id, brokerageId: manager.brokerageId },
    ]);
    send.mockRestore();
  });

  it('không gỡ được cho người công ty khác, cho ADMIN, hay cho chính mình', async () => {
    const { manager, brokerageId } = await createCompany('A');
    const other = await createCompany('B');
    const admin = await createUser(app, { role: 'ADMIN', brokerageId });
    for (const target of [other.agent, admin, manager]) {
      await reset(manager, target.id).expect(403);
      expect(await isOn(target)).toBe(true);
    }
  });

  it('agent không gỡ được cho ai; người mua coi như không tồn tại', async () => {
    const { manager, agent } = await createCompany('A');
    await reset(agent, manager.id).expect(403);
    const buyer = await createUser(app, { mfaEnabled: true, brokerageId: manager.brokerageId });
    await reset(manager, buyer.id).expect(404);
    await http().post(`${URL}/${agent.id}/mfa/reset`).send({}).expect(401);
    expect(await isOn(buyer)).toBe(true);
  });

  it('ADMIN gỡ được cho quản lý của mọi công ty, trừ chính mình', async () => {
    const { manager } = await createCompany('A');
    const admin = await createUser(app, { role: 'ADMIN' });
    await reset(admin, manager.id).expect(204);
    expect(await isOn(manager)).toBe(false);
    await reset(admin, admin.id).expect(403);
  });
});

describe('đổi vai trò', () => {
  const change = (user: User, id: string, role: string) =>
    http().patch(`${URL}/${id}`).set(user.auth).send({ role });
  const roleOf = async ({ id }: User) =>
    (await prisma.user.findUniqueOrThrow({ where: { id } })).role;

  it('quản lý đưa agent lên quản lý rồi trả lại, có AuditLog', async () => {
    const { manager, agent } = await createCompany('A');
    await change(manager, agent.id, 'BROKER_ADMIN').expect(204);
    expect(await roleOf(agent)).toBe('BROKER_ADMIN');
    await list(agent).expect(200);
    await change(manager, agent.id, 'AGENT').expect(204);
    await list(agent).expect(403);
    expect(await prisma.auditLog.count({ where: { action: 'staff.role' } })).toBe(2);
  });

  it('không giao được vai trò ADMIN hay BUYER', async () => {
    const { manager, agent } = await createCompany('A');
    for (const role of ['ADMIN', 'BUYER']) await change(manager, agent.id, role).expect(400);
    expect(await roleOf(agent)).toBe('AGENT');
  });

  it('không đổi được của mình, của công ty khác, của ADMIN; agent và ADMIN không đổi được ai', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    const other = await createCompany('B');
    const admin = await createUser(app, { role: 'ADMIN', brokerageId });
    for (const target of [manager, other.agent, admin]) {
      await change(manager, target.id, 'AGENT').expect(403);
    }
    await change(agent, manager.id, 'AGENT').expect(403);
    await change(admin, agent.id, 'BROKER_ADMIN').expect(403);
    await http().patch(`${URL}/${agent.id}`).send({ role: 'AGENT' }).expect(401);
    expect(await roleOf(manager)).toBe('BROKER_ADMIN');
    expect(await roleOf(other.agent)).toBe('AGENT');
  });
});

describe('gỡ nhân viên', () => {
  const remove = (user: User, id: string, transferToId: string) =>
    http().post(`${URL}/${id}/remove`).set(user.auth).send({ transferToId });

  it('nhà và khách sang người nhận, hồ sơ ẩn đi, bị đăng xuất và thành người mua', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    await prisma.agentProfile.create({ data: { userId: agent.id, isPublished: true } });
    const home = await createListing(app, { agentId: agent.id, brokerageId });
    const lead = await prisma.lead.create({
      data: {
        listingId: home.id,
        brokerageId,
        assignedAgentId: agent.id,
        name: 'Bo',
        email: 'bo@example.com',
      },
    });
    await remove(manager, agent.id, manager.id).expect(204);

    expect(await prisma.user.findUnique({ where: { id: agent.id } })).toMatchObject({
      role: 'BUYER',
      brokerageId: null,
    });
    expect(await prisma.listing.findUnique({ where: { id: home.id } })).toMatchObject({
      agentId: manager.id,
      brokerageId,
    });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).assignedAgentId).toBe(
      manager.id,
    );
    const profile = await prisma.agentProfile.findUniqueOrThrow({ where: { userId: agent.id } });
    expect(profile.isPublished).toBe(false);
    await http().get('/api/v1/users/me').set(agent.auth).expect(401);
    expect(await prisma.auditLog.findFirst({ where: { action: 'staff.remove' } })).toMatchObject({
      actorId: manager.id,
      entityId: agent.id,
      meta: { transferToId: manager.id, listings: 1, leads: 1 },
    });
  });

  it('người nhận phải là nhân viên khác cùng công ty, nếu không thì không đổi gì', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    const other = await createCompany('B');
    const buyer = await createUser(app, { brokerageId });
    const gone = await createUser(app, { role: 'AGENT', brokerageId, deletedAt: new Date() });
    for (const heir of [agent, other.agent, buyer, gone]) {
      await remove(manager, agent.id, heir.id).expect(404);
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: agent.id } })).role).toBe('AGENT');
  });

  it('không gỡ được chính mình hay người công ty khác; agent và ADMIN không gỡ được ai', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    const other = await createCompany('B');
    const admin = await createUser(app, { role: 'ADMIN', brokerageId });
    await remove(manager, manager.id, agent.id).expect(403);
    await remove(manager, other.agent.id, manager.id).expect(403);
    await remove(agent, manager.id, agent.id).expect(403);
    await remove(admin, agent.id, manager.id).expect(403);
    await http().post(`${URL}/${agent.id}/remove`).send({ transferToId: manager.id }).expect(401);
    expect(await prisma.user.count({ where: { role: 'BUYER' } })).toBe(0);
  });
});

describe('chi tiết nhân viên', () => {
  const detail = (user: User, id: string) => http().get(`${URL}/${id}`).set(user.auth);

  it('quản lý thấy số nhà và số khách của nhân viên mình, lọc được nhà theo người', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    const home = await createListing(app, { agentId: agent.id, brokerageId });
    await createListing(app, { agentId: manager.id, brokerageId });
    await prisma.lead.create({
      data: {
        listingId: home.id,
        brokerageId,
        assignedAgentId: agent.id,
        name: 'Bo',
        email: 'bo@example.com',
      },
    });
    const { body, text } = await detail(manager, agent.id).expect(200);
    expect(body.data).toMatchObject({
      email: agent.email,
      homeCount: 1,
      clientCount: 1,
      newClientCount: 1,
      isLocked: false,
    });
    expect(text).not.toContain('bo@example.com');
    const homes = await http()
      .get('/api/v1/listings/managed')
      .query({ agentId: agent.id })
      .set(manager.auth)
      .expect(200);
    expect(homes.body.data.map(({ id }: { id: string }) => id)).toEqual([home.id]);
  });

  it('ADMIN xem được nhân viên; gỡ hai lớp hộ thì quản lý công ty đó thấy trong lịch sử', async () => {
    const { manager, agent } = await createCompany('A');
    const admin = await createUser(app, { role: 'ADMIN' });
    await detail(admin, agent.id).expect(200);
    await prisma.user.update({ where: { id: agent.id }, data: { mfaEnabled: true } });
    await reset(admin, agent.id).expect(204);
    const { body } = await http().get('/api/v1/activity').set(manager.auth).expect(200);
    expect(body.data).toMatchObject([{ action: 'mfa.reset', subject: { id: agent.id } }]);
  });

  it('không xem được người của công ty khác, kể cả nhà của họ; agent 403, khách 401', async () => {
    const { manager, agent } = await createCompany('A');
    const other = await createCompany('B');
    await createListing(app, { agentId: other.agent.id, brokerageId: other.brokerageId });
    await detail(manager, other.agent.id).expect(403);
    await detail(agent, manager.id).expect(403);
    await http().get(`${URL}/${agent.id}`).expect(401);
    const homes = await http()
      .get('/api/v1/listings/managed')
      .query({ agentId: other.agent.id })
      .set(manager.auth)
      .expect(200);
    expect(homes.body.data).toEqual([]);
  });
});

describe('tạm khoá nhân viên', () => {
  const set = (user: User, id: string, action: 'lock' | 'unlock') =>
    http().post(`${URL}/${id}/${action}`).set(user.auth);
  const lockOf = ({ id }: User) =>
    prisma.user.findUniqueOrThrow({
      where: { id },
      select: { lockedAt: true, lockedByManager: true },
    });

  it('khoá thì bị đăng xuất và ẩn hồ sơ, nhà vẫn đứng tên; mở lại thì như cũ', async () => {
    const { manager, agent, brokerageId } = await createCompany('A');
    await prisma.agentProfile.create({ data: { userId: agent.id, isPublished: true } });
    const home = await createListing(app, { agentId: agent.id, brokerageId });
    await http().get(`/api/v1/agents/${agent.id}`).expect(200);

    await set(manager, agent.id, 'lock').expect(204);
    await set(manager, agent.id, 'lock').expect(204);
    await http().get('/api/v1/users/me').set(agent.auth).expect(401);
    await http().get(`/api/v1/agents/${agent.id}`).expect(404);
    expect(await prisma.listing.findUnique({ where: { id: home.id } })).toMatchObject({
      agentId: agent.id,
    });
    const detail = await http().get(`${URL}/${agent.id}`).set(manager.auth).expect(200);
    expect(detail.body.data).toMatchObject({ isLocked: true, isLockedBySupport: false });

    await set(manager, agent.id, 'unlock').expect(204);
    expect(await lockOf(agent)).toEqual({ lockedAt: null, lockedByManager: false });
    await http().get(`/api/v1/agents/${agent.id}`).expect(200);
    const logs = await prisma.auditLog.findMany({
      where: { action: { in: ['user.lock', 'user.unlock'] } },
      orderBy: { createdAt: 'asc' },
    });
    expect(logs).toMatchObject([
      { action: 'user.lock', brokerageId, entityId: agent.id },
      { action: 'user.unlock', brokerageId, entityId: agent.id },
    ]);
  });

  it('không khoá được chính mình, người công ty khác hay ADMIN; agent và ADMIN không dùng được', async () => {
    const a = await createCompany('A');
    const b = await createCompany('B');
    const admin = await createUser(app, { role: 'ADMIN' });
    await http().post(`${URL}/${a.agent.id}/lock`).expect(401);
    for (const [user, target] of [
      [a.manager, a.manager],
      [a.manager, b.agent],
      [a.manager, admin],
      [a.agent, a.manager],
      [admin, a.agent],
    ] as const) {
      await set(user, target.id, 'lock').expect(403);
      expect((await lockOf(target)).lockedAt).toBeNull();
    }
  });

  it('người do hỗ trợ của trang khoá thì quản lý không mở được', async () => {
    const { manager, agent } = await createCompany('A');
    const admin = await createUser(app, { role: 'ADMIN' });
    await http().post(`/api/v1/users/${agent.id}/lock`).set(admin.auth).expect(204);
    await set(manager, agent.id, 'unlock').expect(409);
    // Quản lý khoá thêm lần nữa cũng không chiếm được quyền mở.
    await set(manager, agent.id, 'lock').expect(204);
    await set(manager, agent.id, 'unlock').expect(409);
    expect((await lockOf(agent)).lockedAt).not.toBeNull();
    const detail = await http().get(`${URL}/${agent.id}`).set(manager.auth).expect(200);
    expect(detail.body.data).toMatchObject({ isLocked: true, isLockedBySupport: true });
  });

  it('gỡ người đang bị quản lý khoá thì họ vào lại được như người mua', async () => {
    const { manager, agent } = await createCompany('A');
    await set(manager, agent.id, 'lock').expect(204);
    await http()
      .post(`${URL}/${agent.id}/remove`)
      .set(manager.auth)
      .send({ transferToId: manager.id })
      .expect(204);
    expect(await lockOf(agent)).toEqual({ lockedAt: null, lockedByManager: false });
  });
});
