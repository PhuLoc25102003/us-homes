import { generateKeyPairSync } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readOidcProviders } from '../src/infrastructure/oidc/oidc-providers';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createUser, freshIp } from './support/factories';
import { startFakeOidc } from './support/fake-oidc';

const WEB = 'http://localhost:3000';
let oidc: Awaited<ReturnType<typeof startFakeOidc>>;
let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  oidc = await startFakeOidc();
  app = await createTestApp({}, {}, { oidc: oidc.providers });
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(async () => {
  await app.close();
  await oidc.close();
});

type Provider = 'google' | 'apple';
const cookiesOf = (response: request.Response) =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
const locationOf = (response: request.Response) => String(response.headers.location);

async function start(provider: Provider, query = '') {
  const response = await http()
    .get(`/api/v1/auth/oauth/${provider}${query}`)
    .set(freshIp())
    .expect(302);
  const cookie = cookiesOf(response).find((value) => value.startsWith('oauth_flow='))!;
  return { url: new URL(locationOf(response)), cookie };
}

/** Đi hết luồng như trình duyệt. `params` ghi đè thứ nhà cung cấp gửi về. */
async function signIn(
  provider: Provider,
  claims: Record<string, unknown>,
  { query = '', params = {} }: { query?: string; params?: Record<string, string> } = {},
) {
  const { url, cookie } = await start(provider, query);
  oidc.respondWith({ nonce: url.searchParams.get('nonce'), ...claims });
  const body = { code: 'code', state: url.searchParams.get('state')!, ...params };
  const path = `/api/v1/auth/oauth/${provider}/callback`;
  const call =
    provider === 'apple'
      ? http().post(path).type('form').set('origin', 'https://appleid.apple.com').send(body)
      : http().get(path).query(body);
  return call
    .set({ ...freshIp(), cookie: cookie.split(';')[0]! })
    .expect(303)
    .expect('cache-control', 'no-store');
}

const JANE = { sub: 'sub-1', email: 'Jane@Example.com', email_verified: true, name: 'Jane Doe' };
const accessOf = (response: request.Response) =>
  cookiesOf(response)
    .find((value) => value.startsWith('homes.session_token='))
    ?.split(';')[0];

describe('đăng nhập bằng Google', () => {
  it('lần đầu tạo tài khoản người mua, lần sau vào đúng tài khoản dù email đã đổi', async () => {
    const first = await signIn('google', JANE);
    expect(locationOf(first)).toBe(`${WEB}/account/saved`);
    const { body } = await http()
      .get('/api/v1/users/me')
      .set('cookie', accessOf(first)!)
      .expect(200);
    expect(body.data.user).toMatchObject({
      email: 'jane@example.com',
      displayName: 'Jane Doe',
      role: 'BUYER',
    });

    await signIn('google', { ...JANE, email: 'new@example.com' });
    expect(await prisma.user.count()).toBe(1);
  });

  it('giữ ảnh từ máy chủ của Google, lần đăng nhập sau lấy ảnh mới', async () => {
    const photo = async () => (await prisma.user.findFirstOrThrow()).image;
    const picture = 'https://lh3.googleusercontent.com/a/jane=s96-c';
    await signIn('google', { ...JANE, picture });
    expect(await photo()).toBe(picture);
    await signIn('google', { ...JANE, picture: 'https://example.com/tracker.png' });
    expect(await photo()).toBeNull();
  });

  it('gửi state, nonce, PKCE và khoá; cookie chỉ gửi về đường dẫn này', async () => {
    const { url, cookie } = await start('google');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:4000/api/v1/auth/oauth/google/callback',
    );
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    await signIn('google', JANE);
    expect(oidc.tokenRequests.at(-1)?.get('client_secret')).toBe('test-secret');
    expect(oidc.tokenRequests.at(-1)?.get('code_verifier')).toBeTruthy();
  });

  it('tài khoản chưa xác minh về tay chủ email, người đăng ký trước mất mọi cách vào', async () => {
    const squatter = await createUser(app, {
      email: 'jane@example.com',
      displayName: 'Not Jane',
      mfaEnabled: true,
    });
    await prisma.account.create({
      data: {
        userId: squatter.id,
        providerId: 'credential',
        accountId: squatter.id,
        password: 'old-hash',
      },
    });

    const response = await signIn('google', JANE);
    expect(locationOf(response)).toBe(`${WEB}/account/saved`);
    expect(await prisma.user.findMany()).toMatchObject([
      { id: squatter.id, displayName: 'Jane Doe', emailVerified: true, mfaEnabled: false },
    ]);
    expect(await prisma.account.findMany()).toMatchObject([
      { userId: squatter.id, providerId: 'google', accountId: 'sub-1' },
    ]);
    await http().get('/api/v1/users/me').set('cookie', squatter.auth.cookie).expect(401);
    await http().get('/api/v1/users/me').set('cookie', accessOf(response)!).expect(200);
  });

  it.each([
    ['của nhân viên', { role: 'AGENT' as const }],
    ['đã xoá', { deletedAt: new Date() }],
  ])('không nhận lại tài khoản chưa xác minh %s', async (_name, data) => {
    const owner = await createUser(app, { email: 'jane@example.com', ...data });
    const response = await signIn('google', JANE, { query: '?locale=es' });
    expect(locationOf(response)).toBe(`${WEB}/es/login?error=email_in_use`);
    expect(accessOf(response)).toBeUndefined();
    expect(await prisma.account.count({ where: { userId: owner.id } })).toBe(0);
  });

  it('nối vào tài khoản đã xác minh cùng email', async () => {
    const owner = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    expect(locationOf(await signIn('google', JANE))).toBe(`${WEB}/account/saved`);
    expect(await prisma.account.findMany()).toMatchObject([
      { userId: owner.id, providerId: 'google', accountId: 'sub-1' },
    ]);
  });

  it.each([
    ['email chưa xác minh', { ...JANE, email_verified: false }, {}, 'email_unverified'],
    ['không có email', { sub: 'sub-1' }, {}, 'email_unverified'],
    ['state sai', JANE, { state: 'forged' }, 'failed'],
    ['nonce sai', { ...JANE, nonce: 'forged' }, {}, 'failed'],
    ['người dùng bấm huỷ', JANE, { error: 'access_denied' }, 'cancelled'],
  ])('từ chối khi %s', async (_name, claims, params, error) => {
    const response = await signIn('google', claims, { params: params as Record<string, string> });
    expect(locationOf(response)).toBe(`${WEB}/login?error=${error}`);
    expect(accessOf(response)).toBeUndefined();
    expect(await prisma.user.count()).toBe(0);
  });

  it('từ chối khi không có cookie của lượt đăng nhập, hoặc cookie của nơi khác', async () => {
    const { url, cookie } = await start('apple');
    const query = { code: 'code', state: url.searchParams.get('state')! };
    const callback = () => http().get('/api/v1/auth/oauth/google/callback').query(query);
    for (const headers of [{}, { cookie: cookie.split(';')[0]! }, { cookie: 'oauth_flow=e30' }]) {
      const response = await callback()
        .set({ ...freshIp(), ...headers })
        .expect(303);
      expect(locationOf(response)).toBe(`${WEB}/login?error=failed`);
    }
  });

  it('tài khoản bị khoá hoặc đã xoá không vào được', async () => {
    await signIn('google', JANE);
    await prisma.user.updateMany({ data: { lockedAt: new Date() } });
    const locked = await signIn('google', JANE);
    expect(locationOf(locked)).toBe(`${WEB}/login?error=locked`);
    expect(accessOf(locked)).toBeUndefined();

    await prisma.user.updateMany({ data: { lockedAt: null, deletedAt: new Date() } });
    expect(accessOf(await signIn('google', JANE))).toBeUndefined();
  });
});

describe('đăng nhập bằng Apple', () => {
  it('nhận POST từ Apple, lấy tên ở lần đầu, cookie đi được từ trang khác', async () => {
    const { url, cookie } = await start('apple');
    expect(url.searchParams.get('response_mode')).toBe('form_post');
    expect(cookie).toMatch(/SameSite=None/i);
    expect(cookie).toMatch(/Secure/i);

    const user = JSON.stringify({ name: { firstName: 'Ann', lastName: 'Lee' } });
    const claims = { sub: 'a-1', email: 'x1@privaterelay.appleid.com', email_verified: 'true' };
    const response = await signIn('apple', claims, { params: { user } });
    expect(locationOf(response)).toBe(`${WEB}/account/saved`);
    expect((await prisma.user.findFirstOrThrow()).displayName).toBe('Ann Lee');
  });

  it('nối với tài khoản Google có cùng email đã xác minh', async () => {
    await signIn('google', JANE);
    await signIn('apple', { ...JANE, sub: 'a-1' });
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.account.count()).toBe(2);
  });
});

describe('cấu hình', () => {
  it('chỉ liệt kê nơi đã có khoá; nơi chưa có thì 404, tên lạ thì 400', async () => {
    const { body } = await http().get('/api/v1/auth/oauth/providers').expect(200);
    expect(body.data.providers).toEqual(['google', 'apple']);
    await http().get('/api/v1/auth/oauth/facebook').set(freshIp()).expect(400);

    const plain = await createTestApp();
    const server = request(plain.getHttpServer());
    const list = await server.get('/api/v1/auth/oauth/providers').expect(200);
    expect(list.body.data.providers).toEqual([]);
    await server.get('/api/v1/auth/oauth/google').expect(404);
    await plain.close();
  });

  it('ký khoá Apple bằng ES256 từ file .p8 viết trên một dòng', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string;
    const { apple, google } = readOidcProviders(
      new ConfigService({
        GOOGLE_CLIENT_ID: 'id-only',
        GOOGLE_CLIENT_SECRET: '',
        APPLE_CLIENT_ID: 'com.example.web',
        APPLE_TEAM_ID: 'TEAM',
        APPLE_KEY_ID: 'KEY',
        APPLE_PRIVATE_KEY: pem.replaceAll('\n', '\\n'),
      }) as never,
    );
    expect(google).toBeUndefined();
    const claims = new JwtService().verify<Record<string, unknown>>(await apple!.clientSecret(), {
      publicKey: publicKey.export({ type: 'spki', format: 'pem' }) as string,
      algorithms: ['ES256'],
      issuer: 'TEAM',
      audience: 'https://appleid.apple.com',
    });
    expect(claims.sub).toBe('com.example.web');
  });
});
