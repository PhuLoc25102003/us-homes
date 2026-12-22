import { BadRequestException } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { TurnstileService } from '../src/infrastructure/turnstile/turnstile.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const ORIGIN = 'http://localhost:3000';
const ACCOUNT = {
  email: 'jane@example.com',
  password: 'correct-horse-battery',
  displayName: 'Jane',
};
const { displayName: _displayName, ...CREDENTIALS } = ACCOUNT;

const register = () => http().post('/api/v1/auth/register').set(freshIp()).send(ACCOUNT);
const login = (body: object = CREDENTIALS) =>
  http().post('/api/v1/auth/login').set(freshIp()).send(body);
const refresh = (cookie: string) =>
  http()
    .post('/api/v1/auth/refresh')
    .set({ ...freshIp(), cookie, origin: ORIGIN });

/** Trả `tên=giá trị` của cookie trong response. */
function cookieOf(response: request.Response, name: string): string {
  const cookies = response.headers['set-cookie'] as unknown as string[];
  const cookie = cookies.find((value) => value.startsWith(`${name}=`));
  if (!cookie) throw new Error(`Response không đặt cookie ${name}`);
  return cookie;
}
const pair = (cookie: string) => cookie.split(';')[0] ?? '';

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
    await register().expect(202);
    const session = await login().expect(200);
    const access = cookieOf(session, 'access_token');
    expect(access).toMatch(/HttpOnly/i);
    expect(cookieOf(session, 'refresh_token')).toMatch(/HttpOnly/i);

    const { body } = await http().get('/api/v1/users/me').set('cookie', pair(access)).expect(200);
    expect(body.data.user).toEqual({
      id: expect.any(String),
      email: ACCOUNT.email,
      displayName: 'Jane',
      role: 'BUYER',
    });
  });

  it('email đã có trả kết quả y hệt, không lộ và không ghi đè tài khoản cũ', async () => {
    const first = await register().expect(202);
    const again = await http()
      .post('/api/v1/auth/register')
      .set(freshIp())
      .send({ ...ACCOUNT, password: 'another-long-password' })
      .expect(202);
    expect(again.body).toEqual(first.body);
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
    await register();
    const wrong = await login({ ...CREDENTIALS, password: 'wrong' }).expect(401);
    const unknown = await login({ email: 'nobody@example.com', password: 'wrong' }).expect(401);
    const { requestId: _a, ...wrongError } = wrong.body.error;
    const { requestId: _b, ...unknownError } = unknown.body.error;
    expect(wrongError).toEqual(unknownError);
    expect(wrongError.code).toBe('INVALID_CREDENTIALS');
  });

  it('tài khoản bị khoá không đăng nhập được', async () => {
    await register();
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
});

describe('phiên', () => {
  it('refresh quá 60 lần mỗi phút từ một IP trả 429', async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 61; attempt += 1) {
      const response = await http()
        .post('/api/v1/auth/refresh')
        .set({ ...ip, origin: ORIGIN });
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 60)).toEqual(Array(60).fill(401));
    expect(statuses[60]).toBe(429);
  });

  const start = async () => {
    await register();
    const session = await login();
    return {
      access: pair(cookieOf(session, 'access_token')),
      refresh: pair(cookieOf(session, 'refresh_token')),
    };
  };

  it('refresh xoay vòng; token cũ dùng lại sau đó thu hồi cả họ', async () => {
    const session = await start();
    const rotated = pair(cookieOf(await refresh(session.refresh).expect(200), 'refresh_token'));
    expect(rotated).not.toBe(session.refresh);

    // Vừa xoay xong: coi là hai tab gửi cùng lúc, chưa phải bị đánh cắp.
    await refresh(session.refresh).expect(409);

    await prisma.refreshSession.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    });
    await refresh(session.refresh).expect(401);
    await refresh(rotated).expect(401);
  });

  it('CSRF: đổi dữ liệu bằng cookie cần Origin tin cậy', async () => {
    const { access } = await start();
    const logout = () => http().post('/api/v1/auth/logout').set('cookie', access);
    await logout().expect(403);
    await logout().set('origin', 'https://evil.example').expect(403);
    await logout().set('origin', ORIGIN).expect(204);
  });

  it('đăng xuất mọi nơi vô hiệu access token đang lưu hành', async () => {
    const user = await createUser(app);
    await http().post('/api/v1/auth/logout-all').set(user.auth).expect(204);
    await http().get('/api/v1/users/me').set(user.auth).expect(401);
  });

  it('tài khoản đã xoá mất quyền ngay', async () => {
    const user = await createUser(app);
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    await http().get('/api/v1/users/me').set(user.auth).expect(401);
  });
});
