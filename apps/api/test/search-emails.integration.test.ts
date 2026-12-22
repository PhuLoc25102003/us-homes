import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService, type Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { SearchEmailsService } from '../src/modules/saved-searches/search-emails.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

const outbox: Mail[] = [];
let app: NestFastifyApplication;
let prisma: PrismaService;
let emails: SearchEmailsService;
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  app = await createTestApp({}, {}, { outbox });
  prisma = app.get(PrismaService);
  emails = app.get(SearchEmailsService);
});
beforeEach(async () => {
  outbox.length = 0;
  await resetDatabase(prisma);
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => app.close());

const URL = '/api/v1/saved-searches';
const HOUR = 60 * 60_000;
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR);
const http = () => request(app.getHttpServer());
const setEmail = (user: User, id: string, body: object) =>
  http().put(`${URL}/${id}/email`).set(user.auth).send(body);
const stateOf = async (user: User) =>
  (await http().get(URL).set(user.auth).expect(200)).body.data[0]?.email as string;

/** Người mua có một tìm kiếm đã bật email và một nhà mới khớp. */
async function createBuyer(filters: object = { city: 'San Jose', state: 'CA' }, locale = 'en') {
  const user = await createUser(app, { emailVerified: true });
  const { body } = await http().post(URL).set(user.auth).send({ filters }).expect(201);
  const id = body.data.id as string;
  await setEmail(user, id, { isOn: true, locale }).expect(204);
  return { ...user, searchId: id };
}
const addHome = (hours: number, data: object = {}) =>
  createListing(app, { listedAt: inHours(hours), ...data });
const unsubscribe = (token: string) =>
  http()
    .post(`${URL}/unsubscribe`)
    .query({ token })
    .type('form')
    .send('List-Unsubscribe=One-Click');
const tokenOf = (mail: Mail | undefined) =>
  new globalThis.URL(mail?.unsubscribeUrl ?? '').searchParams.get('token') ?? '';

describe('bật và tắt', () => {
  it('mặc định tắt, khách nhận 401', async () => {
    const user = await createUser(app);
    await http()
      .post(URL)
      .set(user.auth)
      .send({ filters: { city: 'Austin' } })
      .expect(201);
    expect(await stateOf(user)).toBe('off');
    await http().put(`${URL}/any/email`).send({ isOn: true }).expect(401);
  });

  it('B không bật, không tắt được của A', async () => {
    const ann = await createBuyer();
    const bob = await createUser(app);
    await setEmail(bob, ann.searchId, { isOn: false }).expect(204);
    expect(await stateOf(ann)).toBe('on');
    await setEmail(ann, ann.searchId, { isOn: false }).expect(204);
    await setEmail(bob, ann.searchId, { isOn: true }).expect(204);
    expect(await stateOf(ann)).toBe('off');
  });

  it('chưa có địa chỉ công ty thì không bật được, vẫn tắt được', async () => {
    const user = await createBuyer();
    const config = app.get(ConfigService);
    const get = config.get.bind(config) as (...args: unknown[]) => unknown;
    vi.spyOn(config, 'get').mockImplementation((...args: unknown[]) =>
      args[0] === 'MAIL_POSTAL_ADDRESS' ? '' : get(...args),
    );
    expect(await stateOf(user)).toBe('unavailable');
    const { body } = await setEmail(user, user.searchId, { isOn: true }).expect(503);
    expect(body.error.code).toBe('SERVICE_UNAVAILABLE');
    await setEmail(user, user.searchId, { isOn: false }).expect(204);
  });
});

describe('gửi', () => {
  it('gộp các tìm kiếm có nhà mới vào một mail, có địa chỉ và link huỷ nhận', async () => {
    const user = await createBuyer({ city: 'San Jose', state: 'CA', maxPrice: 900_000, beds: 2 });
    for (const filters of [{ city: 'Austin' }, { zip: '95125', baths: 1 }]) {
      const { body } = await http().post(URL).set(user.auth).send({ filters });
      await setEmail(user, body.data.id, { isOn: true });
    }
    await addHome(1, { postalCode: '95125' });
    expect(await emails.sendDue(inHours(2))).toBe(1);

    expect(outbox).toHaveLength(1);
    const [mail] = outbox;
    expect(mail).toMatchObject({ to: user.email, subject: '1 new home for you' });
    expect(mail?.text).toContain('San Jose, CA · Up to $900,000 · 2+ beds: 1 new home');
    expect(mail?.text).toMatch(/\/homes\?\S*city=San\+Jose/);
    expect(mail?.text).toContain('95125');
    expect(mail?.text).not.toContain('city=Austin');
    expect(mail?.text).toContain('Test Realty, 1 Test Street');
    expect(mail?.html).toMatch(/\/unsubscribe\?token=/);
  });

  it('đúng tiếng Tây Ban Nha và không chèn được HTML qua bộ lọc', async () => {
    await createBuyer({ city: '<b>San Jose</b>' }, 'es');
    await addHome(1, { city: '<b>San Jose</b>' });
    await emails.sendDue(inHours(2));
    expect(outbox[0]?.subject).toBe('1 casa nueva para ti');
    expect(outbox[0]?.html).toContain('/es/unsubscribe?token=');
    expect(outbox[0]?.html).not.toContain('<b>');
  });

  it('không có nhà mới thì không gửi; mỗi nhà chỉ báo một lần, mỗi ngày một mail', async () => {
    await createBuyer();
    expect(await emails.sendDue(inHours(1))).toBe(0);
    await addHome(2);
    expect(await emails.sendDue(inHours(3))).toBe(0);
    expect(await emails.sendDue(inHours(24))).toBe(1);
    await addHome(25);
    expect(await emails.sendDue(inHours(26))).toBe(0);
    expect(await emails.sendDue(inHours(48))).toBe(1);
    expect(await emails.sendDue(inHours(72))).toBe(0);
    expect(outbox).toHaveLength(2);
  });

  it('nhà đã xem trên web thì không báo nữa', async () => {
    const user = await createBuyer();
    await createListing(app);
    await http().post(`${URL}/${user.searchId}/viewed`).set(user.auth).expect(204);
    expect(await emails.sendDue(inHours(1))).toBe(0);
  });

  it('bỏ qua tài khoản khoá, đã xoá, chưa xác nhận email và tìm kiếm đã tắt', async () => {
    const buyers = [];
    for (let index = 0; index < 4; index += 1) buyers.push(await createBuyer());
    const [locked, removed, unverified, off] = buyers;
    const update = (user: User | undefined, data: object) =>
      prisma.user.update({ where: { id: user?.id }, data });
    await update(locked, { lockedAt: new Date() });
    await update(removed, { deletedAt: new Date() });
    await update(unverified, { emailVerified: false });
    if (off) await setEmail(off, off.searchId, { isOn: false }).expect(204);
    await addHome(1);
    expect(await emails.sendDue(inHours(2))).toBe(0);
  });

  it('hai instance chạy cùng lúc chỉ gửi một mail', async () => {
    await createBuyer();
    await addHome(1);
    const now = inHours(2);
    const sent = await Promise.all([1, 2, 3].map(() => emails.sendDue(now)));
    expect(sent.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(outbox).toHaveLength(1);
  });

  it('gửi hỏng ở một người thì vẫn gửi người khác, và lần sau gửi lại', async () => {
    const users = [await createBuyer(), await createBuyer()];
    await addHome(1);
    vi.spyOn(app.get(MailService), 'deliver').mockRejectedValueOnce(new Error('down'));
    expect(await emails.sendDue(inHours(2))).toBe(1);
    expect(await emails.sendDue(inHours(3))).toBe(1);
    expect(outbox.map(({ to }) => to).sort()).toEqual(users.map(({ email }) => email).sort());
  });
});

describe('huỷ nhận', () => {
  it('link trong mail tắt mọi tìm kiếm của đúng người đó, bấm lại vẫn được', async () => {
    const ann = await createBuyer();
    const bob = await createBuyer();
    await addHome(1);
    await emails.sendDue(inHours(2));
    const token = tokenOf(outbox.find(({ to }) => to === ann.email));
    await unsubscribe(token).expect(204);
    await unsubscribe(token).expect(204);
    expect([await stateOf(ann), await stateOf(bob)]).toEqual(['off', 'on']);
  });

  it('mã sai, ký bằng khoá khác hoặc dùng cho việc khác trả LINK_INVALID', async () => {
    const ann = await createBuyer();
    const jwt = new JwtService();
    const sign = (secret: string, audience: string) =>
      jwt.sign({}, { secret, audience, subject: ann.id });
    const secret = app.get(ConfigService).get<string>('AUTH_SECRET') ?? '';
    const wrong = [
      'x',
      sign('another-secret-of-at-least-32-characters', 'search-emails:unsubscribe'),
      sign(secret, 'something-else'),
    ];
    for (const token of wrong) {
      const { body } = await unsubscribe(token).expect(400);
      expect(body.error.code).toBe('LINK_INVALID');
    }
    expect(await stateOf(ann)).toBe('on');
  });
});
