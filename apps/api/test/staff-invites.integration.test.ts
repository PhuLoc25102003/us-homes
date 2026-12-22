import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { MailService } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
let send: MockInstance<MailService['send']>;
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
  send = vi.spyOn(app.get(MailService), 'send').mockReturnValue(undefined);
});
beforeEach(async () => {
  await resetDatabase(prisma);
  send.mockClear();
});
afterAll(() => app.close());

const URL = '/api/v1/agents/staff/invites';
const PASSWORD = 'a long enough password';
const http = () => request(app.getHttpServer());
let sequence = 0;
const newEmail = () => `invited-${(sequence += 1)}@example.com`;

async function createManager() {
  const { id: brokerageId, name } = await createBrokerage(app);
  return {
    brokerageId,
    name,
    manager: await createUser(app, { role: 'BROKER_ADMIN', brokerageId }),
  };
}
const post = (user: User, body: object) =>
  http()
    .post(URL)
    .set(user.auth)
    .set(freshIp())
    .send({ role: 'AGENT', ...body });
/** Mời rồi lấy mã trong link của mail, như người nhận. */
async function invite(manager: User, email: string, role = 'AGENT') {
  await post(manager, { email, role }).expect(201);
  return /token=([\w-]+)/.exec(send.mock.lastCall![0].text)![1]!;
}
const offer = (token: string) => http().post(`${URL}/offer`).set(freshIp()).send({ token });
const accept = (token: string, account?: object) =>
  http().post(`${URL}/accept`).set(freshIp()).send({ token, account });
const account = { displayName: 'New Agent', password: PASSWORD };
const logIn = (email: string, password: string) =>
  http().post('/api/v1/auth/login').set(freshIp()).send({ email, password });
const find = (email: string) => prisma.user.findUniqueOrThrow({ where: { email } });

describe('mời nhân viên', () => {
  it('gửi mail có tên công ty, database chỉ giữ bản băm của mã, có AuditLog', async () => {
    const { manager, brokerageId, name } = await createManager();
    const email = newEmail();
    const { body } = await post(manager, { email, locale: 'es' }).expect(201);
    expect(body.data).toEqual({ id: expect.any(String), email, role: 'AGENT', isExpired: false });
    const mail = send.mock.lastCall![0];
    expect(mail).toMatchObject({ to: email, subject: `Únete a ${name} en Homes` });
    const token = /\/es\/join\?token=([\w-]+)/.exec(mail.text)![1]!;
    const row = await prisma.staffInvite.findFirstOrThrow();
    expect(row).toMatchObject({ brokerageId, email });
    expect(JSON.stringify(row)).not.toContain(token);
    expect(await prisma.auditLog.findFirst({ where: { action: 'staff.invite' } })).toMatchObject({
      actorId: manager.id,
      brokerageId,
      entityId: row.id,
      meta: { role: 'AGENT' },
    });
  });

  it('mời lại thì link cũ hết dùng được, danh sách vẫn một dòng', async () => {
    const { manager } = await createManager();
    const email = newEmail();
    const old = await invite(manager, email);
    const fresh = await invite(manager, email, 'BROKER_ADMIN');
    await offer(old).expect(400);
    expect((await offer(fresh).expect(200)).body.data.role).toBe('BROKER_ADMIN');
    expect((await http().get(URL).set(manager.auth).expect(200)).body.data).toHaveLength(1);
  });

  it('người đã ở công ty này thì báo 409; người của công ty khác thì không nói ra', async () => {
    const { manager, brokerageId } = await createManager();
    const other = await createManager();
    const colleague = await createUser(app, { role: 'AGENT', brokerageId });
    await post(manager, { email: colleague.email }).expect(409);
    const token = await invite(manager, other.manager.email);
    await offer(token).expect(409);
    await accept(token).expect(409);
    expect((await find(other.manager.email)).brokerageId).toBe(other.brokerageId);
  });

  it('không mời được vai trò ADMIN hay BUYER', async () => {
    const { manager } = await createManager();
    for (const role of ['ADMIN', 'BUYER']) {
      await post(manager, { email: newEmail(), role }).expect(400);
    }
  });

  it('khách 401; người mua, agent, ADMIN 403; quản lý chưa có công ty 403', async () => {
    const { brokerageId } = await createManager();
    const email = newEmail();
    await http().get(URL).expect(401);
    await http().post(URL).send({ email, role: 'AGENT' }).expect(401);
    for (const role of ['BUYER', 'AGENT', 'ADMIN'] as const) {
      const user = await createUser(app, { role, brokerageId });
      await http().get(URL).set(user.auth).expect(403);
      await post(user, { email }).expect(403);
    }
    await post(await createUser(app, { role: 'BROKER_ADMIN' }), { email }).expect(403);
    expect(await prisma.staffInvite.count()).toBe(0);
  });

  it('công ty B không thấy và không huỷ được lời mời của A; huỷ xong link hết dùng được', async () => {
    const { manager } = await createManager();
    const other = await createManager();
    const token = await invite(manager, newEmail());
    const { id } = await prisma.staffInvite.findFirstOrThrow();
    expect((await http().get(URL).set(other.manager.auth).expect(200)).body.data).toEqual([]);
    await http().delete(`${URL}/${id}`).set(other.manager.auth).expect(403);
    await http().delete(`${URL}/${id}`).expect(401);
    await offer(token).expect(200);
    await http().delete(`${URL}/${id}`).set(manager.auth).expect(204);
    await http().delete(`${URL}/${id}`).set(manager.auth).expect(404);
    await offer(token).expect(400);
  });
});

describe('nhận lời mời', () => {
  it('người chưa có tài khoản đặt tên và mật khẩu, rồi đăng nhập được', async () => {
    const { manager, brokerageId, name } = await createManager();
    const email = newEmail();
    const token = await invite(manager, email);
    expect((await offer(token).expect(200)).body.data).toEqual({
      brokerageName: name,
      email,
      role: 'AGENT',
      needsAccount: true,
    });
    await accept(token).expect(422);
    await accept(token, { ...account, password: 'short' }).expect(400);
    await accept(token, account).expect(204);
    expect(await find(email)).toMatchObject({
      role: 'AGENT',
      brokerageId,
      displayName: 'New Agent',
      emailVerified: true,
    });
    await logIn(email, PASSWORD).expect(200);
    await accept(token, account).expect(400);
    expect(await prisma.staffInvite.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: 'staff.join' } })).toBe(1);
  });

  it('người đã có tài khoản chỉ đổi vai trò, giữ tên và cách đăng nhập', async () => {
    const { manager, brokerageId } = await createManager();
    const buyer = await createUser(app, { emailVerified: true, displayName: 'Ann' });
    const token = await invite(manager, buyer.email, 'BROKER_ADMIN');
    expect((await offer(token).expect(200)).body.data.needsAccount).toBe(false);
    await accept(token, account).expect(204);
    expect(await find(buyer.email)).toMatchObject({
      role: 'BROKER_ADMIN',
      brokerageId,
      displayName: 'Ann',
    });
    expect(await prisma.account.count({ where: { userId: buyer.id } })).toBe(0);
    await http().get('/api/v1/users/me').set(buyer.auth).expect(200);
  });

  it('tài khoản người khác tạo trước bằng email này mất mật khẩu và phiên cũ', async () => {
    const { manager } = await createManager();
    const squatter = await createUser(app, { emailVerified: false });
    await prisma.account.create({
      data: {
        userId: squatter.id,
        providerId: 'credential',
        accountId: squatter.id,
        password: 'x',
      },
    });
    const token = await invite(manager, squatter.email);
    expect((await offer(token).expect(200)).body.data.needsAccount).toBe(true);
    await accept(token, account).expect(204);
    await http().get('/api/v1/users/me').set(squatter.auth).expect(401);
    expect(await prisma.account.count({ where: { userId: squatter.id } })).toBe(1);
    await logIn(squatter.email, PASSWORD).expect(200);
  });

  it('link sai hoặc hết hạn 400; tài khoản bị khoá hay đã xoá 409', async () => {
    const { manager } = await createManager();
    await offer('nope').expect(400);
    await accept('nope', account).expect(400);
    const token = await invite(manager, newEmail());
    await prisma.staffInvite.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
    await offer(token).expect(400);
    await accept(token, account).expect(400);
    const { body } = await http().get(URL).set(manager.auth).expect(200);
    expect(body.data[0].isExpired).toBe(true);
    for (const state of [{ lockedAt: new Date() }, { deletedAt: new Date() }]) {
      const user = await createUser(app, { emailVerified: true, ...state });
      await accept(await invite(manager, user.email), account).expect(409);
      expect((await find(user.email)).role).toBe('BUYER');
    }
  });

  it('bấm hai lần cùng lúc chỉ một lần thành công', async () => {
    const { manager } = await createManager();
    const token = await invite(manager, newEmail());
    const results = await Promise.all([accept(token, account), accept(token, account)]);
    expect(results.filter(({ status }) => status === 204)).toHaveLength(1);
  });
});
