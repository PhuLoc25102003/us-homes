import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Role } from '@homes/shared';
import { hash } from 'argon2';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BETTER_AUTH } from '../src/common/auth/session.service';
import type { BetterAuth } from '../src/common/auth/better-auth';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createUser, freshIp } from './support/factories';
import { startFakeOidc } from './support/fake-oidc';

let oidc: Awaited<ReturnType<typeof startFakeOidc>>;
let app: NestFastifyApplication;
let prisma: PrismaService;
const outbox: Mail[] = [];
const http = () => request(app.getHttpServer());
type Auth = { cookie: string; origin: string };

beforeAll(async () => {
  oidc = await startFakeOidc();
  app = await createTestApp({}, {}, { oidc: oidc.providers, outbox });
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(async () => {
  await app.close();
  await oidc.close();
});

const PASSWORD = 'correct-horse-battery';
const post = (path: string, body: object, auth: Partial<Auth> = {}) =>
  http()
    .post(`/api/v1/auth/${path}`)
    .set({ ...freshIp(), ...auth })
    .send(body);

/** Khoá trong `otpauth://` là base32 của khoá mà Better Auth dùng. */
function codeFrom(uri: string): Promise<{ code: string }> {
  const encoded = new URL(uri).searchParams.get('secret') ?? '';
  let bits = '';
  for (const letter of encoded) {
    bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0');
  }
  const bytes = (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2));
  const secret = Buffer.from(bytes).toString();
  return app.get<BetterAuth>(BETTER_AUTH).api.generateTOTP({ body: { secret } });
}

async function createMember(role: Role = 'AGENT') {
  const user = await createUser(app, { role, mfaEnabled: false, emailVerified: true });
  await prisma.account.create({
    data: {
      userId: user.id,
      providerId: 'credential',
      accountId: user.id,
      password: await hash(PASSWORD),
    },
  });
  return user;
}
async function turnOn(auth: Auth, input: { password?: string } = { password: PASSWORD }) {
  const { body } = await post('mfa/setup', input, auth)
    .expect(200)
    .expect('cache-control', 'no-store');
  const { uri, backupCodes } = body.data as { uri: string; backupCodes: string[] };
  const confirmed = await post('mfa/confirm', await codeFrom(uri), auth).expect(204);
  return { uri, backupCodes, cookie: cookieOf(confirmed) };
}
const cookiesOf = (response: request.Response) =>
  ((response.headers['set-cookie'] ?? []) as unknown as string[]).filter(
    (value) => !/Max-Age=0/i.test(value),
  );
const cookieOf = (response: request.Response) =>
  cookiesOf(response)
    .map((value) => value.split(';')[0])
    .join('; ');
const logIn = (email: string) => post('login', { email, password: PASSWORD });
const me = (cookie: string) => http().get('/api/v1/users/me').set('cookie', cookie);

describe('bật và tắt', () => {
  it('chỉ có hiệu lực sau khi nhập đúng một mã, khoá không lưu dạng đọc được', async () => {
    const { id, email, auth } = await createMember();
    const { body } = await post('mfa/setup', { password: PASSWORD }, auth).expect(200);
    expect(body.data.backupCodes).toHaveLength(10);
    await post('mfa/confirm', { code: '000000' }, auth).expect(400);
    expect((await logIn(email).expect(200)).body.data.needsCode).toBe(false);

    await post('mfa/confirm', await codeFrom(body.data.uri), auth).expect(204);
    const row = await prisma.twoFactor.findUniqueOrThrow({ where: { userId: id } });
    expect(row.verified).toBe(true);
    expect(row.backupCodes).not.toContain(body.data.backupCodes[0]);
    expect((await logIn(email).expect(200)).body.data).toEqual({ user: null, needsCode: true });
  });

  it('sai mật khẩu thì không bật, không tắt, không đổi mã dự phòng được', async () => {
    const { auth } = await createMember();
    const wrong = { password: 'wrong-password-123' };
    const { body } = await post('mfa/setup', wrong, auth).expect(400);
    expect(body.error.code).toBe('PASSWORD_INVALID');
    await post('mfa/setup', {}, auth).expect(400);

    const { cookie } = await turnOn(auth);
    const current = { ...auth, cookie };
    await post('mfa/disable', wrong, current).expect(400);
    await post('mfa/backup-codes', wrong, current).expect(400);
    expect(await prisma.user.count({ where: { mfaEnabled: true } })).toBe(1);
  });

  it('tài khoản không có mật khẩu phải vừa đăng nhập xong mới bật, tắt, đổi mã được', async () => {
    const user = await createUser(app, { emailVerified: true });
    const age = () =>
      prisma.session.updateMany({
        where: { userId: user.id },
        data: { createdAt: new Date(Date.now() - 2 * 60 * 60_000) },
      });
    const { cookie } = await turnOn(user.auth, {});
    const current = { ...user.auth, cookie };
    await post('mfa/backup-codes', {}, current).expect(200);

    await age();
    for (const path of ['mfa/setup', 'mfa/backup-codes', 'mfa/disable']) {
      const { body } = await post(path, {}, current).expect(403);
      expect(body.error.code).toBe('LOGIN_AGAIN');
    }
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).mfaEnabled).toBe(true);
  });

  it('đang bật thì không tạo khoá mới đè lên được', async () => {
    const { auth } = await createMember();
    const { cookie } = await turnOn(auth);
    await post('mfa/setup', { password: PASSWORD }, { ...auth, cookie }).expect(409);
  });

  it('tắt xong đăng nhập không hỏi mã; mọi thay đổi ghi AuditLog', async () => {
    const { id, email, auth } = await createMember();
    const { cookie } = await turnOn(auth);
    const current = { ...auth, cookie };
    await post('mfa/backup-codes', { password: PASSWORD }, current).expect(200);
    await post('mfa/disable', { password: PASSWORD }, current).expect(204);
    expect((await logIn(email).expect(200)).body.data.needsCode).toBe(false);
    const logs = await prisma.auditLog.findMany({ where: { actorId: id } });
    expect(logs.map(({ action }) => action).sort()).toEqual([
      'mfa.backup-codes.renew',
      'mfa.disable',
      'mfa.enable',
    ]);
  });

  it('cần đăng nhập; mỗi người chỉ thấy và sửa được của mình', async () => {
    await http().get('/api/v1/auth/mfa').expect(401);
    await post('mfa/setup', { password: PASSWORD }).expect(401);
    const a = await createMember();
    const b = await createMember('BUYER');
    const { cookie } = await turnOn(a.auth);
    const status = async (auth: string) =>
      (await http().get('/api/v1/auth/mfa').set('cookie', auth).expect(200)).body.data;
    expect(await status(cookie)).toEqual({ isEnabled: true, isRequired: true, hasPassword: true });
    expect(await status(b.auth.cookie)).toEqual({
      isEnabled: false,
      isRequired: false,
      hasPassword: true,
    });
    await post('mfa/disable', { password: PASSWORD }, b.auth).expect(204);
    expect((await status(cookie)).isEnabled).toBe(true);
  });
});

describe('đăng nhập', () => {
  it('đúng mật khẩu nhưng chưa nhập mã thì chưa có phiên', async () => {
    const { email, auth } = await createMember();
    const { uri } = await turnOn(auth);
    const pending = cookieOf(await logIn(email).expect(200));
    await me(pending).expect(401);

    const done = await post('login/code', await codeFrom(uri), { cookie: pending }).expect(200);
    expect(done.body.data.user.email).toBe(email);
    await me(cookieOf(done)).expect(200);
  });

  it('vào bằng mã gửi qua mail vẫn phải nhập mã hai lớp', async () => {
    const { email, auth } = await createMember();
    const { uri } = await turnOn(auth);
    outbox.length = 0;
    await post('login/email-code', { email }).expect(202);
    const code = /\b\d{6}\b/.exec(outbox[0]?.text ?? '')?.[0];
    const first = await post('login/email-code/verify', { email, code }).expect(200);
    expect(first.body.data).toEqual({ user: null, needsCode: true });
    const pending = cookieOf(first);
    await me(pending).expect(401);
    const done = await post('login/code', await codeFrom(uri), { cookie: pending }).expect(200);
    await me(cookieOf(done)).expect(200);
  });

  it('mã dự phòng dùng được một lần', async () => {
    const { email, auth } = await createMember();
    const { backupCodes } = await turnOn(auth);
    const code = { code: backupCodes[0] };
    const first = cookieOf(await logIn(email));
    await post('login/code', code, { cookie: first }).expect(200);
    const second = cookieOf(await logIn(email));
    const { body } = await post('login/code', code, { cookie: second }).expect(400);
    expect(body.error.code).toBe('MFA_CODE_INVALID');
  });

  it('không có bước mật khẩu thì mã đúng cũng không vào được', async () => {
    const { auth } = await createMember();
    const { uri } = await turnOn(auth);
    const { body } = await post('login/code', await codeFrom(uri)).expect(400);
    expect(body.error.code).toBe('MFA_EXPIRED');
  });

  it('sai quá 5 lần thì phải đăng nhập lại, kể cả khi mã sau đó đúng', async () => {
    const { email, auth } = await createMember();
    const { uri } = await turnOn(auth);
    const pending = { cookie: cookieOf(await logIn(email)) };
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await post('login/code', { code: '000000' }, pending).expect(400);
    }
    const { body } = await post('login/code', await codeFrom(uri), pending).expect(400);
    expect(body.error.code).toBe('MFA_EXPIRED');
  });

  it('tài khoản bị khoá giữa chừng không vào được', async () => {
    const { id, email, auth } = await createMember();
    const { uri } = await turnOn(auth);
    const pending = { cookie: cookieOf(await logIn(email)) };
    await prisma.user.update({ where: { id }, data: { lockedAt: new Date() } });
    await post('login/code', await codeFrom(uri), pending).expect(403);
  });

  it('vào bằng Google cũng phải nhập mã; người không có mật khẩu bật được', async () => {
    const claims = { sub: 'sub-1', email: 'jane@example.com', email_verified: true, name: 'Jane' };
    const google = async () => {
      const begin = await http().get('/api/v1/auth/oauth/google').set(freshIp()).expect(302);
      const url = new URL(String(begin.headers.location));
      oidc.respondWith({ nonce: url.searchParams.get('nonce'), ...claims });
      return http()
        .get('/api/v1/auth/oauth/google/callback')
        .query({ code: 'code', state: url.searchParams.get('state') })
        .set({ ...freshIp(), cookie: cookieOf(begin) })
        .expect(303);
    };
    const auth = { cookie: cookieOf(await google()), origin: 'http://localhost:3000' };
    const { uri } = await turnOn(auth, {});

    const again = await google();
    expect(again.headers.location).toBe('http://localhost:3000/two-factor');
    const pending = cookieOf(again);
    await me(pending).expect(401);
    const done = await post('login/code', await codeFrom(uri), { cookie: pending }).expect(200);
    await me(cookieOf(done)).expect(200);
  });
});

describe('khu làm việc của nhân viên', () => {
  it.each(['AGENT', 'BROKER_ADMIN', 'ADMIN'] as const)(
    '%s chưa bật thì bị chặn, bật xong thì vào được',
    async (role) => {
      const { auth } = await createMember(role);
      const homes = (cookie: string) =>
        http().get('/api/v1/listings/managed').set('cookie', cookie);
      const { body } = await homes(auth.cookie).expect(403);
      expect(body.error.code).toBe('MFA_REQUIRED');
      await me(auth.cookie).expect(200);
      const { cookie } = await turnOn(auth);
      await homes(cookie).expect(200);
    },
  );
});
