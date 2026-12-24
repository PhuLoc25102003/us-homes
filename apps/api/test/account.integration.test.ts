import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { hash } from 'argon2';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountMailer } from '../src/common/auth/account-mailer';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
let sendMail: ReturnType<typeof vi.spyOn>;
type User = Awaited<ReturnType<typeof createUser>>;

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
const NEW_PASSWORD = 'another-horse-battery';
const http = () => request(app.getHttpServer());
const logIn = (email: string, password: string) =>
  http().post('/api/v1/auth/login').set(freshIp()).send({ email, password });
const cookieOf = (response: request.Response) =>
  ((response.headers['set-cookie'] ?? []) as unknown as string[])
    .map((value) => value.split(';')[0])
    .join('; ');

async function createMember(data: Parameters<typeof createUser>[1] = {}) {
  const user = await createUser(app, { emailVerified: true, ...data });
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

describe('đổi tên', () => {
  const rename = (user: User, displayName: string) =>
    http().patch('/api/v1/users/me').set(user.auth).send({ displayName });

  it('khách nhận 401, tên trống nhận 400', async () => {
    await http().patch('/api/v1/users/me').send({ displayName: 'X' }).expect(401);
    await rename(await createUser(app), '  ').expect(400);
  });

  it('chỉ đổi tên của mình, bỏ qua trường khác, và không chép tên người mua vào nhật ký', async () => {
    const user = await createUser(app, { displayName: 'Ann' });
    const other = await createUser(app, { displayName: 'Bob' });
    const { body } = await http()
      .patch('/api/v1/users/me')
      .set(user.auth)
      .send({ displayName: ' Ann Lee ', role: 'ADMIN', id: other.id })
      .expect(200);
    expect(body.data.user).toMatchObject({ id: user.id, displayName: 'Ann Lee', role: 'BUYER' });
    expect(await prisma.user.findUnique({ where: { id: other.id } })).toMatchObject({
      displayName: 'Bob',
      role: 'BUYER',
    });
    const [log] = await prisma.auditLog.findMany({ where: { action: 'user.rename' } });
    expect(log).toMatchObject({ actorId: user.id });
    expect(JSON.stringify(log)).not.toContain('Ann');
  });

  it('nhân viên: nhật ký có tên cũ và mới; lưu tên cũ thì không ghi gì', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const user = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann' });
    await rename(user, 'Ann').expect(200);
    expect(await prisma.auditLog.count({ where: { action: 'user.rename' } })).toBe(0);
    await rename(user, 'Ann Lee').expect(200);
    expect(await prisma.auditLog.findFirst({ where: { action: 'user.rename' } })).toMatchObject({
      brokerageId,
      meta: { changes: [{ field: 'name', from: 'Ann', to: 'Ann Lee' }] },
    });
  });
});

describe('đổi mật khẩu', () => {
  const change = (headers: object, currentPassword: string, newPassword = NEW_PASSWORD) =>
    http()
      .post('/api/v1/auth/password')
      .set({ ...freshIp(), ...headers })
      .send({ currentPassword, newPassword, locale: 'es' });

  it('khách nhận 401, mật khẩu mới ngắn nhận 400', async () => {
    await change({}, PASSWORD).expect(401);
    await change((await createMember()).auth, PASSWORD, 'short').expect(400);
  });

  it('sai mật khẩu cũ thì không đổi gì', async () => {
    const user = await createMember();
    const { body } = await change(user.auth, 'wrong-password-1').expect(400);
    expect(body.error.code).toBe('PASSWORD_INVALID');
    await logIn(user.email, PASSWORD).expect(200);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('đăng xuất thiết bị khác, giữ thiết bị này, gửi mail và ghi nhật ký', async () => {
    const user = await createMember();
    const elsewhere = cookieOf(await logIn(user.email, PASSWORD).expect(200));
    const response = await change(user.auth, PASSWORD).expect(204);
    const me = (cookie: string) => http().get('/api/v1/users/me').set({ cookie });
    await me(cookieOf(response)).expect(200);
    await me(elsewhere).expect(401);
    await me(user.auth.cookie).expect(401);
    await logIn(user.email, PASSWORD).expect(401);
    await logIn(user.email, NEW_PASSWORD).expect(200);
    expect(sendMail).toHaveBeenCalledWith(
      'passwordChanged',
      user.email,
      'es',
      expect.stringContaining('/es/forgot-password'),
    );
    expect(await prisma.auditLog.count({ where: { action: 'password.change' } })).toBe(1);
  });

  it('nhân viên bật xác thực hai lớp cũng đổi được và không phải nhập lại mã', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const user = await createMember({ role: 'AGENT', brokerageId });
    const response = await change(user.auth, PASSWORD).expect(204);
    await http()
      .get('/api/v1/leads')
      .set({ cookie: cookieOf(response) })
      .expect(200);
  });

  it('chưa có mật khẩu: báo 409, và xin được link đặt mật khẩu cho đúng email của mình', async () => {
    const user = await createUser(app, { emailVerified: true });
    await prisma.account.create({
      data: { userId: user.id, providerId: 'google', accountId: 'g-1' },
    });
    await change(user.auth, PASSWORD).expect(409);
    await http().post('/api/v1/auth/password/link').set(freshIp()).send({}).expect(401);
    await http()
      .post('/api/v1/auth/password/link')
      .set({ ...freshIp(), ...user.auth })
      .send({ locale: 'en', email: 'other@example.com' })
      .expect(204);
    await vi.waitFor(() =>
      expect(sendMail).toHaveBeenCalledWith(
        'resetPassword',
        user.email,
        'en',
        expect.stringContaining('/reset-password'),
      ),
    );
    expect(sendMail).toHaveBeenCalledTimes(1);
  });
});

describe('thiết bị đang đăng nhập', () => {
  const URL = '/api/v1/auth/devices';
  const CHROME =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
  const list = async (user: User) =>
    (await http().get(URL).set(user.auth).expect(200)).body.data as {
      id: string;
      isCurrent: boolean;
    }[];
  const addSession = (userId: string, data: object = {}) =>
    prisma.session.create({
      data: {
        userId,
        token: `token-${Math.random()}`,
        ipAddress: '203.0.113.9',
        userAgent: CHROME,
        expiresAt: new Date('2030-01-01'),
        ...data,
      },
    });

  it('khách nhận 401', async () => {
    await http().get(URL).expect(401);
    await http().delete(URL).expect(401);
    await http().delete(`${URL}/x`).expect(401);
  });

  it('máy này đứng đầu, bỏ phiên hết hạn, không có token hay IP', async () => {
    const user = await createUser(app);
    await addSession(user.id);
    await addSession(user.id, { expiresAt: new Date('2020-01-01') });
    const { body, text } = await http().get(URL).set(user.auth).expect(200);
    expect(body.data).toEqual([
      expect.objectContaining({ isCurrent: true }),
      expect.objectContaining({ isCurrent: false, browser: 'Chrome', os: 'Windows' }),
    ]);
    expect(text).not.toMatch(/token|203\.0\.113/);
  });

  it('đóng một phiên, rồi mọi phiên khác; phiên đang dùng thì không đóng được ở đây', async () => {
    const user = await createUser(app);
    const phone = await addSession(user.id);
    await addSession(user.id);
    await addSession(user.id);
    await http().delete(`${URL}/${phone.id}`).set(user.auth).expect(204);
    await http().delete(`${URL}/${phone.id}`).set(user.auth).expect(404);
    const [current, ...others] = await list(user);
    expect(others).toHaveLength(2);
    await http().delete(`${URL}/${current!.id}`).set(user.auth).expect(404);
    await http().delete(URL).set(user.auth).expect(204);
    expect(await list(user)).toEqual([current]);
    expect(await prisma.auditLog.count({ where: { action: 'session.end' } })).toBe(2);
  });

  it('B không thấy và không đóng được phiên của A', async () => {
    const ann = await createUser(app);
    const bob = await createUser(app);
    const [annSession] = await list(ann);
    expect(await list(bob)).toHaveLength(1);
    await http().delete(`${URL}/${annSession!.id}`).set(bob.auth).expect(404);
    await http().delete(URL).set(bob.auth).expect(204);
    expect(await list(ann)).toHaveLength(1);
  });
});

describe('tin đã gửi', () => {
  const URL = '/api/v1/users/me/messages';

  async function createLead(email: string, message: string, data: object = {}) {
    const { id: listingId } = await createListing(app);
    return prisma.lead.create({
      data: { listingId, name: 'Typed name', phone: '+14085550100', email, message, ...data },
    });
  }

  it('khách nhận 401', () => http().get(URL).expect(401));

  it('chỉ có tin của email mình, không kèm việc nội bộ của công ty', async () => {
    const user = await createUser(app, { emailVerified: true });
    await createLead(user.email, 'Is it free?', {
      tourDate: new Date('2030-05-01'),
      tourPart: 'morning',
      status: 'closed',
      note: 'Internal note',
    });
    await createLead('ann@example.com', 'From Ann');
    const { body, text } = await http().get(URL).set(user.auth).expect(200);
    expect(body.data).toEqual([
      expect.objectContaining({
        message: 'Is it free?',
        tourDate: '2030-05-01',
        tourPart: 'morning',
        listing: expect.objectContaining({ isRemoved: false }),
      }),
    ]);
    expect(text).not.toMatch(/From Ann|Internal note|closed|Typed name|4085550100/);
  });

  it('kèm lời công ty đã trả lời, chỉ của tin mình', async () => {
    const user = await createUser(app, { emailVerified: true });
    const agent = await createUser(app, { role: 'AGENT' });
    const mine = await createLead(user.email, 'Is it free?');
    const other = await createLead('ann@example.com', 'From Ann');
    await prisma.leadReply.createMany({
      data: [
        { leadId: mine.id, senderId: agent.id, message: 'Yes, come by.' },
        { leadId: other.id, senderId: agent.id, message: 'Hi Ann' },
      ],
    });
    const { body, text } = await http().get(URL).set(user.auth).expect(200);
    expect(body.data[0]).toMatchObject({
      replyCount: 1,
      replies: [{ message: 'Yes, come by.', senderName: expect.any(String) }],
    });
    expect(text).not.toMatch(/Hi Ann/);
    expect(text).not.toContain(agent.email);
  });

  it('gửi lúc đang đăng nhập thì là tin của mình dù điền email khác', async () => {
    const [user, other] = [await createUser(app), await createUser(app, { emailVerified: true })];
    const { id: listingId } = await createListing(app);
    const send = (auth: Record<string, string>, message: string) =>
      http()
        .post('/api/v1/leads')
        .set({ ...auth, ...freshIp() })
        .send({ listingId, name: 'Ann', email: 'another@example.com', message })
        .expect(202);
    await send(user.auth, 'Logged in');
    await send({}, 'Logged out');
    const read = async (auth: Record<string, string>) =>
      (await http().get(URL).set(auth).expect(200)).body.data;
    expect(await read(user.auth)).toMatchObject([{ message: 'Logged in' }]);
    expect(await read(other.auth)).toEqual([]);
  });

  it('email chưa xác minh thì trống', async () => {
    const user = await createUser(app);
    await createLead(user.email, 'secret');
    const { body } = await http().get(URL).set(user.auth).expect(200);
    expect(body.data).toEqual([]);
  });

  it('chia trang bằng cursor, mới nhất trước', async () => {
    const user = await createUser(app, { emailVerified: true });
    for (const day of [1, 2, 3]) {
      await createLead(user.email, `Message ${day}`, { createdAt: new Date(2026, 0, day) });
    }
    const page = async (cursor?: string) =>
      (await http().get(URL).query({ limit: 2, cursor }).set(user.auth).expect(200)).body;
    const first = await page();
    const last = await page(first.meta.nextCursor);
    const messages = [...first.data, ...last.data].map((item: { message: string }) => item.message);
    expect(messages).toEqual(['Message 3', 'Message 2', 'Message 1']);
    expect(last.meta.nextCursor).toBeNull();
  });
});
