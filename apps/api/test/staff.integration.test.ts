import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountMailer } from '../src/common/auth/account-mailer';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser } from './support/factories';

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
        isSelf: false,
      },
      {
        id: manager.id,
        name: 'A manager',
        email: manager.email,
        role: 'BROKER_ADMIN',
        mfaEnabled: true,
        isSelf: true,
      },
    ]);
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
