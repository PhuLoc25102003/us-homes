import { BadRequestException } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { TurnstileService } from '../src/infrastructure/turnstile/turnstile.service';
import { LOGINS_PER_EMAIL } from '../src/modules/auth/auth-throttler.guard';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createUser, freshIp } from './support/factories';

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

const ORIGIN = 'http://localhost:3000';
/** Mỗi ca một email, vì số mail gửi tới một địa chỉ bị giới hạn. */
let ACCOUNT: { email: string; password: string; displayName: string };
let CREDENTIALS: { email: string; password: string };
let sequence = 0;
beforeEach(() => {
  CREDENTIALS = { email: `jane-${(sequence += 1)}@example.com`, password: 'correct-horse-battery' };
  ACCOUNT = { ...CREDENTIALS, displayName: 'Jane' };
});

const post = (path: string, body: object, headers: Record<string, string> = freshIp()) =>
  http().post(`/api/v1/auth/${path}`).set(headers).send(body);
const register = (body: object = ACCOUNT) => post('register', body);
const login = (body: object = CREDENTIALS) => post('login', body);

/** Mã trong link của mail gần nhất. */
function tokenOf(mail: Mail | undefined): string {
  const url = /https?:\S+/.exec(mail?.text ?? '')?.[0];
  if (!url) throw new Error('Không có mail nào chứa link');
  return new URL(url).searchParams.get('token') ?? '';
}
/** Đăng ký rồi bấm link xác minh. */
async function signUp() {
  await register().expect(202);
  await post('verify-email', { token: tokenOf(outbox.at(-1)) }).expect(204);
  outbox.length = 0;
}

const pair = (cookie: string) => cookie.split(';')[0] ?? '';
function sessionCookie(response: request.Response): string {
  const cookies = (response.headers['set-cookie'] ?? []) as unknown as string[];
  const cookie = cookies.find((value) => value.startsWith('homes.session_token='));
  if (!cookie) throw new Error('Response không đặt cookie phiên');
  return cookie;
}
const me = (cookie: string) => http().get('/api/v1/users/me').set('cookie', cookie);

describe('đăng ký và đăng nhập', () => {
  it('không qua bước chống bot thì không tạo tài khoản', async () => {
    const check = vi
      .spyOn(app.get(TurnstileService), 'assertHuman')
      .mockRejectedValueOnce(new BadRequestException());
    await http()
      .post('/api/v1/auth/register')
      .set({ 'x-forwarded-for': '10.9.9.9' })
      .send({ ...ACCOUNT, turnstileToken: 'token' })
      .expect(400);
    expect(check).toHaveBeenCalledWith('token', '10.9.9.9');
    expect(await prisma.user.count()).toBe(0);
    check.mockRestore();
  });

  it('đăng ký, đăng nhập, đọc tài khoản bằng cookie httpOnly', async () => {
    await signUp();
    const cookie = sessionCookie(await login().expect(200));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const { body } = await http().get('/api/v1/users/me').set('cookie', pair(cookie)).expect(200);
    expect(body.data.user).toEqual({
      id: expect.any(String),
      email: ACCOUNT.email,
      displayName: 'Jane',
      role: 'BUYER',
    });
  });

  it('email đã có trả kết quả y hệt, không lộ và không ghi đè tài khoản cũ', async () => {
    await signUp();
    const [user] = await prisma.user.findMany();
    const first = await register().expect(202);
    const again = await http()
      .post('/api/v1/auth/register')
      .set(freshIp())
      .send({ ...ACCOUNT, password: 'another-long-password' })
      .expect(202);
    expect(again.body).toEqual(first.body);
    expect(await prisma.user.findMany()).toEqual([user]);
    await login().expect(200);
  });

  it('client không tự đặt được vai trò', async () => {
    await http()
      .post('/api/v1/auth/register')
      .set(freshIp())
      .send({ ...ACCOUNT, role: 'ADMIN' })
      .expect(202);
    expect(await prisma.user.findFirstOrThrow()).toMatchObject({ role: 'BUYER' });
  });

  it('sai mật khẩu và email lạ trả cùng một lỗi', async () => {
    await signUp();
    const wrong = await login({ ...CREDENTIALS, password: 'wrong' }).expect(401);
    const unknown = await login({ email: 'nobody@example.com', password: 'wrong' }).expect(401);
    const { requestId: _a, ...wrongError } = wrong.body.error;
    const { requestId: _b, ...unknownError } = unknown.body.error;
    expect(wrongError).toEqual(unknownError);
    expect(wrongError.code).toBe('INVALID_CREDENTIALS');
  });

  it('tài khoản bị khoá không đăng nhập được', async () => {
    await signUp();
    await prisma.user.updateMany({ data: { lockedAt: new Date() } });
    const { body } = await login().expect(403);
    expect(body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('dò mật khẩu một email quá 5 lần mỗi phút trả 429', async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const response = await http()
        .post('/api/v1/auth/login')
        .set(ip)
        .send({ email: 'target@example.com', password: 'guess' });
      statuses.push(response.status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('một IP thử nhiều email quá 20 lần mỗi phút trả 429', async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      const response = await http()
        .post('/api/v1/auth/login')
        .set(ip)
        .send({ email: `target-${attempt}@example.com`, password: 'guess' });
      statuses.push(response.status);
    }
    expect(statuses).toEqual([...Array<number>(20).fill(401), 429]);
  });
});

describe('xác minh email', () => {
  it('chưa xác minh thì không vào được; đúng mật khẩu thì gửi lại mail', async () => {
    await register({ ...ACCOUNT, locale: 'es' }).expect(202);
    expect(outbox).toMatchObject([{ to: ACCOUNT.email, subject: 'Confirma tu correo' }]);
    expect(outbox[0]?.text).toContain(`${ORIGIN}/es/verify-email?token=`);

    await login({ ...CREDENTIALS, password: 'wrong' }).expect(401);
    expect(outbox).toHaveLength(1);
    const { body } = await login().expect(403);
    expect(body.error.code).toBe('EMAIL_NOT_VERIFIED');
    expect(outbox).toHaveLength(2);

    await post('verify-email', { token: tokenOf(outbox[1]) }).expect(204);
    await login().expect(200);
  });

  it('link sai trả LINK_INVALID', async () => {
    const { body } = await post('verify-email', { token: 'forged' }).expect(400);
    expect(body.error.code).toBe('LINK_INVALID');
  });

  it('mail không chứa tên người đăng ký nhập, vì có thể gửi tới người lạ', async () => {
    await register({ ...ACCOUNT, displayName: 'Click evil.example' }).expect(202);
    expect(JSON.stringify(outbox)).not.toContain('evil.example');
  });

  it('đăng ký lại email đã có thì chủ hộp thư nhận mail báo', async () => {
    await signUp();
    await register().expect(202);
    expect(outbox).toMatchObject([{ to: ACCOUNT.email, subject: 'You already have an account' }]);
  });
});

describe('mã đăng nhập gửi qua mail', () => {
  const askCode = (email = ACCOUNT.email) => post('login/email-code', { email });
  const useCode = (code: string, email = ACCOUNT.email) =>
    post('login/email-code/verify', { email, code });
  const codeOf = (mail: Mail | undefined) => /\b\d{6}\b/.exec(mail?.text ?? '')?.[0] ?? '';
  const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

  it('vào được không cần mật khẩu, mã dùng một lần, mail không để mã ở tiêu đề', async () => {
    await signUp();
    await askCode().expect(202);
    expect(outbox).toMatchObject([{ to: ACCOUNT.email, subject: 'Your login code' }]);
    const code = codeOf(outbox[0]);
    const response = await useCode(`${code.slice(0, 3)} ${code.slice(3)}`).expect(200);
    expect(response.body.data).toMatchObject({
      needsCode: false,
      user: { email: ACCOUNT.email },
    });
    await me(pair(sessionCookie(response))).expect(200);

    const again = await useCode(code).expect(400);
    expect(again.body.error.code).toBe('LOGIN_CODE_INVALID');
    await login().expect(200);
  });

  it('email lạ trả y hệt, không tạo tài khoản, chủ hộp thư được mời đăng ký', async () => {
    await signUp();
    const known = await askCode().expect(202);
    outbox.length = 0;
    const unknown = await askCode('nobody@example.com').expect(202);
    expect(unknown.body).toEqual(known.body);
    expect(outbox).toMatchObject([
      { to: 'nobody@example.com', subject: 'There is no account for this email' },
    ]);
    expect(outbox[0]?.text).toContain(`${ORIGIN}/signup`);

    const { requestId: _a, ...knownError } = (await useCode('000000')).body.error;
    const { requestId: _b, ...unknownError } = (await useCode('000000', 'nobody@example.com')).body
      .error;
    expect(unknownError).toEqual(knownError);
    expect(await prisma.user.count()).toBe(1);
  });

  it('mã của người này không vào được tài khoản người khác', async () => {
    await signUp();
    await createUser(app, { email: 'victim@example.com' });
    await askCode();
    await useCode(codeOf(outbox[0]), 'victim@example.com').expect(400);
  });

  it('sai 3 lần thì mã đúng cũng hết dùng được', async () => {
    await signUp();
    await askCode();
    const code = codeOf(outbox[0]);
    for (let attempt = 0; attempt < 3; attempt += 1) await useCode(wrong(code)).expect(400);
    const { body } = await useCode(code).expect(400);
    expect(body.error.code).toBe('LOGIN_CODE_INVALID');
  });

  it('mã hết hạn sau 10 phút, và database không giữ mã đọc được', async () => {
    await signUp();
    await askCode();
    const [row] = await prisma.verification.findMany();
    expect(JSON.stringify(row)).not.toContain(codeOf(outbox[0]));
    const minutes = (row!.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(9);
    expect(minutes).toBeLessThanOrEqual(10);
    await prisma.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
    await useCode(codeOf(outbox[0])).expect(400);
  });

  it('mã mới thay mã cũ', async () => {
    await signUp();
    await askCode();
    await askCode();
    const [first, second] = outbox.map(codeOf);
    if (first !== second) await useCode(first!).expect(400);
    await useCode(second!).expect(200);
  });

  it('người đăng ký trước bằng email của người khác mất quyền khi chủ thật vào bằng mã', async () => {
    await register({ ...ACCOUNT, password: 'attacker-password' });
    await askCode();
    await useCode(codeOf(outbox.at(-1))).expect(200);
    await login({ ...CREDENTIALS, password: 'attacker-password' }).expect(401);
  });

  it('tài khoản bị khoá không vào được; tài khoản đã xoá không nhận mail', async () => {
    await signUp();
    await prisma.user.updateMany({ data: { lockedAt: new Date() } });
    await askCode();
    const { body } = await useCode(codeOf(outbox[0])).expect(403);
    expect(body.error.code).toBe('ACCOUNT_LOCKED');
    outbox.length = 0;
    await prisma.user.updateMany({ data: { deletedAt: new Date() } });
    await askCode().expect(202);
    expect(outbox).toEqual([]);
  });

  it('một địa chỉ chỉ nhận 3 mã trong 15 phút', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) statuses.push((await askCode('target@example.com')).status);
    expect(statuses).toEqual([202, 202, 202, 429]);
  });
});

describe('quên mật khẩu', () => {
  const NEW_PASSWORD = 'a-brand-new-password';
  const forgot = (email: string) => post('forgot-password', { email });

  it('đổi mật khẩu, đăng xuất phiên cũ, link chỉ dùng một lần', async () => {
    await signUp();
    const cookie = pair(sessionCookie(await login()));
    await forgot(ACCOUNT.email).expect(202);
    const token = tokenOf(outbox[0]);
    await post('reset-password', { token, password: NEW_PASSWORD }).expect(204);

    await me(cookie).expect(401);
    await login().expect(401);
    await login({ ...CREDENTIALS, password: NEW_PASSWORD }).expect(200);
    const again = await post('reset-password', { token, password: NEW_PASSWORD }).expect(400);
    expect(again.body.error.code).toBe('LINK_INVALID');
  });

  it('email lạ trả y hệt và không gửi mail; tài khoản đã xoá cũng vậy', async () => {
    await signUp();
    const known = await forgot(ACCOUNT.email).expect(202);
    outbox.length = 0;
    const unknown = await forgot('nobody@example.com').expect(202);
    expect(unknown.body).toEqual(known.body);
    await prisma.user.updateMany({ data: { deletedAt: new Date() } });
    await forgot(ACCOUNT.email).expect(202);
    expect(outbox).toEqual([]);
  });

  it('link hết hạn sau 1 giờ', async () => {
    await signUp();
    await forgot(ACCOUNT.email);
    const [row] = await prisma.verification.findMany();
    const minutes = (row!.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(58);
    expect(minutes).toBeLessThanOrEqual(60);
    await prisma.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });
    await post('reset-password', { token: tokenOf(outbox[0]), password: NEW_PASSWORD }).expect(400);
    await login().expect(200);
  });

  it('người đăng ký trước bằng email của người khác mất quyền khi chủ thật đặt lại', async () => {
    await register({ ...ACCOUNT, password: 'attacker-password' });
    await forgot(ACCOUNT.email);
    await post('reset-password', {
      token: tokenOf(outbox.at(-1)),
      password: NEW_PASSWORD,
    }).expect(204);
    await login({ ...CREDENTIALS, password: 'attacker-password' }).expect(401);
    await login({ ...CREDENTIALS, password: NEW_PASSWORD }).expect(200);
  });

  it('database không giữ mã dùng được', async () => {
    await signUp();
    await forgot(ACCOUNT.email);
    const rows = await prisma.verification.findMany();
    expect(JSON.stringify(rows)).not.toContain(tokenOf(outbox[0]));
  });

  it('một địa chỉ chỉ nhận 3 mail trong 15 phút, dù gọi từ nhiều IP', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      statuses.push((await forgot('flood@example.com')).status);
    }
    expect(statuses).toEqual([202, 202, 202, 429]);
  });
});

describe('phiên', () => {
  it('IP lấy từ Fastify, không từ header khách tự đặt', async () => {
    await signUp();
    await post('login', CREDENTIALS, {
      'x-forwarded-for': '10.8.8.8',
      'x-homes-client-ip': '6.6.6.6',
    }).expect(200);
    expect(await prisma.session.findMany()).toMatchObject([{ ipAddress: '10.8.8.8' }]);
  });

  it('dùng sau hơn một ngày thì được gia hạn, hết hạn thì bị từ chối', async () => {
    const user = await createUser(app);
    const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);
    await prisma.session.updateMany({ data: { expiresAt: inDays(20) } });
    expect(sessionCookie(await me(user.auth.cookie).expect(200))).toMatch(/Max-Age=2592000/i);
    const [session] = await prisma.session.findMany();
    expect(session!.expiresAt.getTime()).toBeGreaterThan(inDays(29).getTime());

    await prisma.session.updateMany({ data: { expiresAt: inDays(-1) } });
    await me(user.auth.cookie).expect(401);
  });

  it('cookie bị sửa không dùng được', async () => {
    const { auth } = await createUser(app);
    const [session] = await prisma.session.findMany();
    await me(`homes.session_token=${session!.token}`).expect(401);
    await me(auth.cookie.replace(/=.{4}/, '=AAAA')).expect(401);
  });

  it('CSRF: đổi dữ liệu bằng cookie cần Origin tin cậy', async () => {
    const { auth } = await createUser(app);
    const logout = () => http().post('/api/v1/auth/logout').set('cookie', auth.cookie);
    await logout().expect(403);
    await logout().set('origin', 'https://evil.example').expect(403);
    await logout().set('origin', ORIGIN).expect(204);
    await me(auth.cookie).expect(401);
  });

  it('CSRF: trang khác không đăng nhập hộ được, dù là form hay fetch', async () => {
    await signUp();
    const foreign = (origin: string) =>
      http()
        .post('/api/v1/auth/login')
        .set({ ...freshIp(), origin });
    for (const origin of ['https://evil.example', 'null']) {
      const form = await foreign(origin).type('form').send(CREDENTIALS).expect(403);
      expect(form.headers['set-cookie']).toBeUndefined();
      await foreign(origin).send(CREDENTIALS).expect(403);
    }
    await foreign(ORIGIN).send(CREDENTIALS).expect(200);
    // Máy chủ và công cụ không phải trình duyệt thì không gửi `Origin`.
    await login().expect(200);
  });

  it('dò mật khẩu một email từ nhiều IP vẫn bị chặn, email khác không bị ảnh hưởng', async () => {
    const wrong = { email: CREDENTIALS.email, password: 'wrong-password-123' };
    const attempts = await Promise.all(
      // Dải IP riêng: `freshIp` xoay vòng, có thể trúng IP mà ca khác đã dùng hết lượt.
      Array.from({ length: LOGINS_PER_EMAIL.limit }, (_, i) =>
        post('login', wrong, { 'x-forwarded-for': `10.9.${i}.1` }),
      ),
    );
    expect(new Set(attempts.map(({ status }) => status))).toEqual(new Set([401]));
    const { body } = await login(wrong).expect(429);
    expect(body.error.code).toBe('TOO_MANY_REQUESTS');
    await login({ ...wrong, email: `other-${CREDENTIALS.email}` }).expect(401);
  }, 60_000);

  it('đăng xuất mọi nơi chỉ xoá phiên của mình', async () => {
    const [ann, bob] = [await createUser(app), await createUser(app)];
    await http().post('/api/v1/auth/logout-all').set(ann.auth).expect(204);
    await me(ann.auth.cookie).expect(401);
    await me(bob.auth.cookie).expect(200);
  });

  it.each(['deletedAt', 'lockedAt'])('tài khoản có %s mất quyền ngay', async (field) => {
    const user = await createUser(app);
    await prisma.user.update({ where: { id: user.id }, data: { [field]: new Date() } });
    await me(user.auth.cookie).expect(401);
  });
});
