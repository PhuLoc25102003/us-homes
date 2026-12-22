import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { hash } from 'argon2';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountMailer } from '../src/common/auth/account-mailer';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser, freshIp } from './support/factories';
import { createAuthenticator } from './support/fake-authenticator';

let app: NestFastifyApplication;
let prisma: PrismaService;
let sendMail: ReturnType<typeof vi.spyOn>;
type User = Awaited<ReturnType<typeof createUser>>;
type Authenticator = ReturnType<typeof createAuthenticator>;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  await resetDatabase(prisma);
  sendMail = vi.spyOn(app.get(AccountMailer), 'sendAccountMail').mockReturnValue(undefined);
});
afterEach(() => sendMail.mockRestore());
afterAll(() => app.close());

const PASSWORD = 'correct-horse-battery';
const http = () => request(app.getHttpServer());
const post = (path: string, body: object, headers: object = {}) =>
  http()
    .post(`/api/v1/auth/${path}`)
    .set({ ...freshIp(), ...headers })
    .send(body);
const cookieOf = (response: request.Response) =>
  ((response.headers['set-cookie'] ?? []) as unknown as string[])
    .map((value) => value.split(';')[0])
    .join('; ');
const withCookie = (user: User, extra: string) => ({
  ...user.auth,
  cookie: `${user.auth.cookie}; ${extra}`,
});
const list = (user: User) => http().get('/api/v1/auth/passkeys').set(user.auth);

async function createMember(data: Parameters<typeof createUser>[1] = {}) {
  const user = await createUser(app, { emailVerified: true, ...data });
  const password = await hash(PASSWORD);
  await prisma.account.create({
    data: { userId: user.id, providerId: 'credential', accountId: user.id, password },
  });
  return user;
}

async function startAdding(user: User, input: object = { password: PASSWORD }) {
  const response = await post('passkeys/options', input, user.auth).expect(200);
  const challenge = response.body.data.challenge as string;
  return { challenge, headers: withCookie(user, cookieOf(response)), response };
}
async function addPasskey(user: User, input?: object): Promise<Authenticator> {
  const authenticator = createAuthenticator();
  const { challenge, headers } = await startAdding(user, input);
  const credential = authenticator.create(challenge);
  await post('passkeys', { credential, locale: 'es' }, headers).expect(204);
  return authenticator;
}
async function startLogin() {
  const response = await post('login/passkey/options', {}).expect(200);
  return { challenge: response.body.data.challenge as string, cookie: cookieOf(response) };
}
async function logIn(authenticator: Authenticator, options?: Parameters<Authenticator['get']>[1]) {
  const { challenge, cookie } = await startLogin();
  return post('login/passkey', { credential: authenticator.get(challenge, options) }, { cookie });
}

describe('thêm passkey', () => {
  it('khách nhận 401', async () => {
    await http().get('/api/v1/auth/passkeys').expect(401);
    await post('passkeys/options', {}).expect(401);
    await http().delete('/api/v1/auth/passkeys/x').expect(401);
  });

  it('đúng mật khẩu thì thêm được, có tên, mail báo và AuditLog', async () => {
    const user = await createMember();
    await addPasskey(user);
    const { body, text } = await list(user).expect(200);
    expect(body.data).toEqual([
      { id: expect.any(String), name: '1Password', createdAt: expect.any(String) },
    ]);
    expect(text).not.toMatch(/publicKey|credentialID/i);
    expect(sendMail.mock.calls).toEqual([
      ['passkeyAdded', user.email, 'es', expect.stringMatching(/\/es\/account\/settings$/)],
    ]);
    expect(await prisma.auditLog.findMany({ where: { entity: 'passkey' } })).toMatchObject([
      { action: 'passkey.add', actorId: user.id, entityId: body.data[0].id },
    ]);
  });

  it('luôn đòi vân tay hoặc PIN, và không cho giữ lại trong cache', async () => {
    const { response } = await startAdding(await createMember());
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body.data).toMatchObject({
      rp: { id: 'localhost' },
      authenticatorSelection: { userVerification: 'required', residentKey: 'required' },
    });
  });

  it('thiếu hoặc sai mật khẩu thì không bắt đầu được', async () => {
    const { auth } = await createMember();
    for (const input of [{}, { password: 'wrong-password-123' }]) {
      const { body } = await post('passkeys/options', input, auth);
      expect(body.error.code).toMatch(/PASSWORD_INVALID/);
    }
  });

  it('tài khoản không có mật khẩu phải vừa đăng nhập xong', async () => {
    const user = await createUser(app, { emailVerified: true });
    await addPasskey(user, {});
    const createdAt = new Date(Date.now() - 2 * 60 * 60_000);
    await prisma.session.updateMany({ where: { userId: user.id }, data: { createdAt } });
    const { body } = await post('passkeys/options', {}, user.auth).expect(403);
    expect(body.error.code).toBe('LOGIN_AGAIN');
  });

  it('không nhận passkey từ web khác, không có PIN, hoặc dùng lại mã thử thách', async () => {
    const user = await createMember();
    for (const options of [{ origin: 'https://evil.example' }, { isVerified: false }]) {
      const { challenge, headers } = await startAdding(user);
      const credential = createAuthenticator().create(challenge, options);
      const { body } = await post('passkeys', { credential }, headers).expect(400);
      expect(body.error.code).toBe('PASSKEY_FAILED');
    }
    const { challenge, headers } = await startAdding(user);
    const credential = createAuthenticator().create(challenge);
    await post('passkeys', { credential }, headers).expect(204);
    const again = createAuthenticator().create(challenge);
    await post('passkeys', { credential: again }, headers).expect(400);
    expect(await prisma.passkey.count()).toBe(1);
  });

  it('B không dùng được lượt thêm của A', async () => {
    const ann = await createMember();
    const bob = await createMember();
    const response = await post('passkeys/options', { password: PASSWORD }, ann.auth).expect(200);
    const credential = createAuthenticator().create(response.body.data.challenge);
    await post('passkeys', { credential }, withCookie(bob, cookieOf(response))).expect(400);
    expect(await prisma.passkey.count()).toBe(0);
  });
});

describe('xem và xoá', () => {
  it('B không xem, không xoá được passkey của A; chủ xoá xong thì hết đăng nhập được', async () => {
    const ann = await createMember();
    const bob = await createMember();
    const authenticator = await addPasskey(ann);
    const { id } = (await list(ann).expect(200)).body.data[0];
    expect((await list(bob).expect(200)).body.data).toEqual([]);
    const remove = (user: User) => http().delete(`/api/v1/auth/passkeys/${id}`).set(user.auth);
    await remove(bob).expect(404);
    expect((await logIn(authenticator)).status).toBe(200);

    await remove(ann).expect(204);
    await remove(ann).expect(404);
    expect((await logIn(authenticator)).body.error.code).toBe('PASSKEY_FAILED');
    expect(await prisma.auditLog.count({ where: { action: 'passkey.remove' } })).toBe(1);
  });
});

describe('đăng nhập', () => {
  it('vào thẳng, kể cả khi bật xác thực hai lớp', async () => {
    const user = await createMember({ role: 'AGENT' });
    const authenticator = await addPasskey(user);
    const response = await logIn(authenticator);
    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ id: user.id, email: user.email });
    await http().get('/api/v1/users/me').set('cookie', cookieOf(response)).expect(200);
  });

  it('tài khoản bị khoá trả ACCOUNT_LOCKED, đã xoá thì không vào được', async () => {
    const user = await createMember();
    const authenticator = await addPasskey(user);
    await prisma.user.update({ where: { id: user.id }, data: { lockedAt: new Date() } });
    const locked = await logIn(authenticator);
    expect([locked.status, locked.body.error.code]).toEqual([403, 'ACCOUNT_LOCKED']);
    await prisma.user.update({
      where: { id: user.id },
      data: { lockedAt: null, deletedAt: new Date() },
    });
    expect((await logIn(authenticator)).status).toBe(401);
  });

  it('email chưa xác nhận thì không vào được và không có phiên mới', async () => {
    const user = await createMember();
    const authenticator = await addPasskey(user);
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: false } });
    const before = await prisma.session.count();
    const response = await logIn(authenticator);
    expect([response.status, response.body.error.code]).toEqual([401, 'PASSKEY_FAILED']);
    expect(await prisma.session.count()).toBe(before);
  });

  it('từ chối máy lạ, web khác, không có PIN, và mã thử thách đã dùng', async () => {
    const authenticator = await addPasskey(await createMember());
    expect((await logIn(createAuthenticator())).status).toBe(401);
    expect((await logIn(authenticator, { origin: 'https://evil.example' })).status).toBe(401);
    expect((await logIn(authenticator, { rpId: 'evil.example' })).status).toBe(401);
    expect((await logIn(authenticator, { isVerified: false })).status).toBe(401);

    const { challenge, cookie } = await startLogin();
    const send = () =>
      post('login/passkey', { credential: authenticator.get(challenge) }, { cookie });
    await send().expect(200);
    await send().expect(401);
    await post('login/passkey', { credential: { id: 'x' } }).expect(400);
  });
});

it('gỡ xác thực hai lớp cho nhân viên thì xoá luôn passkey trong máy bị mất', async () => {
  const { id: brokerageId } = await createBrokerage(app);
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
  const agent = await createMember({ role: 'AGENT', brokerageId });
  const authenticator = await addPasskey(agent);
  await http()
    .post(`/api/v1/agents/staff/${agent.id}/mfa/reset`)
    .set(manager.auth)
    .send({})
    .expect(204);
  expect((await logIn(authenticator)).status).toBe(401);
});
