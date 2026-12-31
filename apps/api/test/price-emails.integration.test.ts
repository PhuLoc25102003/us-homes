import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService, type Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { PriceEmailsService } from '../src/modules/saved-homes/price-emails.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

const outbox: Mail[] = [];
let app: NestFastifyApplication;
let prisma: PrismaService;
let emails: PriceEmailsService;
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  app = await createTestApp({}, {}, { outbox });
  prisma = app.get(PrismaService);
  emails = app.get(PriceEmailsService);
});
beforeEach(async () => {
  outbox.length = 0;
  await resetDatabase(prisma);
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => app.close());

const URL = '/api/v1/saved-homes';
const DAY = 86_400_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY);
const http = () => request(app.getHttpServer());
const setEmail = (user: User, isOn: boolean, locale = 'en') =>
  http().put(`${URL}/price-emails`).set(user.auth).send({ isOn, locale });
const stateOf = async (user: User) =>
  (await http().get(`${URL}/price-emails`).set(user.auth).expect(200)).body.data.email as string;

/** Nhà của một agent, giá 500.000, đổi giá qua API như thật. */
async function addHome(data: object = {}) {
  const agent = await createUser(app, { role: 'AGENT' });
  const { id, addressLine } = await createListing(app, { agentId: agent.id, ...data });
  const edit = (body: object) =>
    http().patch(`/api/v1/listings/${id}`).set(agent.auth).send(body).expect(200);
  return { id, addressLine, edit };
}
type Home = Awaited<ReturnType<typeof addHome>>;
const save = (user: User, home: Home) => http().put(`${URL}/${home.id}`).set(user.auth).expect(204);

/** Người mua đã bật email và lưu các nhà này. */
async function createBuyer(homes: Home[], locale = 'en') {
  const user = await createUser(app, { emailVerified: true });
  await setEmail(user, true, locale).expect(204);
  for (const home of homes) await save(user, home);
  return user;
}
/** Hộp thư trên web có thể gửi kèm `Origin` của họ. */
const unsubscribe = (token: string) =>
  http().post(`${URL}/unsubscribe`).set('origin', 'https://mail.example').query({ token });
const tokenOf = (mail: Mail | undefined) =>
  new globalThis.URL(mail?.unsubscribeUrl ?? '').searchParams.get('token') ?? '';

describe('bật và tắt', () => {
  it('mặc định tắt, khách nhận 401, B không đụng được tới của A', async () => {
    const [ann, bob] = [await createUser(app), await createUser(app)];
    expect(await stateOf(ann)).toBe('off');
    await setEmail(ann, true).expect(204);
    expect([await stateOf(ann), await stateOf(bob)]).toEqual(['on', 'off']);
    await setEmail(bob, false).expect(204);
    expect(await stateOf(ann)).toBe('on');
    await http().get(`${URL}/price-emails`).expect(401);
    await http().put(`${URL}/price-emails`).send({ isOn: true }).expect(401);
  });

  it('chưa có địa chỉ công ty thì không bật được, vẫn tắt được', async () => {
    const user = await createBuyer([]);
    const config = app.get(ConfigService);
    const get = config.get.bind(config) as (...args: unknown[]) => unknown;
    vi.spyOn(config, 'get').mockImplementation((...args: unknown[]) =>
      args[0] === 'MAIL_POSTAL_ADDRESS' ? '' : get(...args),
    );
    expect(await stateOf(user)).toBe('unavailable');
    const { body } = await setEmail(user, true).expect(503);
    expect(body.error.code).toBe('SERVICE_UNAVAILABLE');
    await setEmail(user, false).expect(204);
  });
});

describe('gửi', () => {
  it('gộp mọi nhà giảm giá vào một mail, có giá mới, số tiền giảm và link huỷ', async () => {
    const homes = [await addHome(), await addHome(), await addHome()];
    const user = await createBuyer(homes);
    await homes[0]?.edit({ priceUsd: 490_000 });
    await homes[0]?.edit({ priceUsd: 480_000 });
    await homes[1]?.edit({ priceUsd: 450_000 });
    expect(await emails.sendDue(inDays(1))).toBe(1);

    expect(outbox).toHaveLength(1);
    const [mail] = outbox;
    expect(mail).toMatchObject({ to: user.email, subject: 'Price cuts on 2 homes you saved' });
    expect(mail?.text).toContain(
      `${homes[0]?.addressLine}, San Jose, CA: now $480,000, down $20,000`,
    );
    expect(mail?.text).toContain('now $450,000, down $50,000');
    expect(mail?.text).toContain(`/${homes[1]?.id}`);
    expect(mail?.text).not.toContain(homes[2]?.id);
    expect(mail?.text).toContain('Test Realty, 1 Test Street');
    expect(mail?.html).toMatch(/\/unsubscribe\?token=\S+from=prices/);
    expect(mail?.unsubscribeUrl).toContain('/api/v1/saved-homes/unsubscribe?token=');
  });

  it('đúng tiếng Tây Ban Nha và không chèn được HTML qua địa chỉ', async () => {
    const home = await addHome({ addressLine: '<b>1 Oak St</b>' });
    await createBuyer([home], 'es');
    await home.edit({ priceUsd: 450_000 });
    await emails.sendDue(inDays(1));
    expect(outbox[0]?.subject).toBe('Bajó de precio una casa que guardaste');
    expect(outbox[0]?.html).toContain('/es/homes/');
    expect(outbox[0]?.html).not.toContain('<b>');
  });

  it('tăng giá, giảm rồi tăng lại, hoặc chỉ đổi trạng thái thì không gửi', async () => {
    const homes = [await addHome(), await addHome(), await addHome()];
    await createBuyer(homes);
    await homes[0]?.edit({ priceUsd: 510_000 });
    await homes[1]?.edit({ priceUsd: 450_000 });
    await homes[1]?.edit({ priceUsd: 500_000 });
    await homes[2]?.edit({ status: 'pending' });
    await homes[2]?.edit({ status: 'active' });
    expect(await emails.sendDue(inDays(1))).toBe(0);
  });

  it('không báo lần giảm có trước khi lưu nhà, và nhà không còn bán', async () => {
    const [early, sold] = [await addHome(), await addHome()];
    const user = await createBuyer([sold]);
    await early.edit({ priceUsd: 450_000 });
    await save(user, early);
    await sold.edit({ priceUsd: 450_000, status: 'sold' });
    expect(await emails.sendDue(inDays(1))).toBe(0);
  });

  it('mỗi lần giảm chỉ báo một lần, mỗi ngày tối đa một mail', async () => {
    const home = await addHome();
    await createBuyer([home]);
    await home.edit({ priceUsd: 450_000 });
    expect(await emails.sendDue(inDays(0.5))).toBe(0);
    expect(await emails.sendDue(inDays(1))).toBe(1);
    expect(await emails.sendDue(inDays(1.5))).toBe(0);
    expect(await emails.sendDue(inDays(2))).toBe(0);
  });

  it('bỏ qua người đã tắt, bị khoá, đã xoá hoặc chưa xác nhận email', async () => {
    const home = await addHome();
    const users = [];
    for (let index = 0; index < 4; index += 1) users.push(await createBuyer([home]));
    const [off, locked, removed, unverified] = users;
    const update = (user: User | undefined, data: object) =>
      prisma.user.update({ where: { id: user?.id }, data });
    if (off) await setEmail(off, false).expect(204);
    await update(locked, { lockedAt: new Date() });
    await update(removed, { deletedAt: new Date() });
    await update(unverified, { emailVerified: false });
    await home.edit({ priceUsd: 450_000 });
    expect(await emails.sendDue(inDays(1))).toBe(0);
  });

  it('nhiều instance chạy cùng lúc chỉ gửi một mail; gửi hỏng thì lần sau gửi lại', async () => {
    const home = await addHome();
    await createBuyer([home]);
    await home.edit({ priceUsd: 450_000 });
    vi.spyOn(app.get(MailService), 'deliver').mockRejectedValueOnce(new Error('down'));
    expect(await emails.sendDue(inDays(1))).toBe(0);
    const now = inDays(1.1);
    const sent = await Promise.all([1, 2, 3].map(() => emails.sendDue(now)));
    expect(sent.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(outbox).toHaveLength(1);
  });
});

describe('huỷ nhận', () => {
  it('link trong mail tắt đúng loại mail của đúng người, bấm lại vẫn được', async () => {
    const home = await addHome();
    const [ann, bob] = [await createBuyer([home]), await createBuyer([home])];
    await home.edit({ priceUsd: 450_000 });
    await emails.sendDue(inDays(1));
    const token = tokenOf(outbox.find(({ to }) => to === ann.email));
    const wrongList = await http()
      .post('/api/v1/saved-searches/unsubscribe')
      .query({ token })
      .expect(400);
    expect(wrongList.body.error.code).toBe('LINK_INVALID');
    await unsubscribe(token).expect(204);
    await unsubscribe(token).expect(204);
    expect([await stateOf(ann), await stateOf(bob)]).toEqual(['off', 'on']);
    await unsubscribe('x').expect(400);
  });
});
