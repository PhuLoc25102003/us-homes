import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Lead } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService, type Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;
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

async function setup(lead: { email?: string | null; status?: 'new' | 'closed' } = {}) {
  const { id: brokerageId } = await createBrokerage(app);
  const agent = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann Agent' });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
  const listing = await createListing(app, { agentId: agent.id, brokerageId });
  const { id } = await prisma.lead.create({
    data: {
      listingId: listing.id,
      brokerageId,
      assignedAgentId: agent.id,
      name: 'Jane',
      email: 'jane@example.com',
      locale: 'es',
      ...lead,
    },
  });
  return { brokerageId, agent, manager, id };
}
const reply = (user: User, id: string, message = 'Yes, <b>it is</b>.\nSee you!') =>
  http().post(`/api/v1/leads/${id}/replies`).set(user.auth).send({ message });
const inboxOf = async (user: User) =>
  ((await http().get('/api/v1/leads').set(user.auth).expect(200)).body as { data: Lead[] }).data;

it('gửi mail cho khách, trả lời thì về agent, rồi lưu cạnh tin', async () => {
  const { agent, manager, id } = await setup();
  const { body } = await reply(agent, id).expect(201);
  expect(body.data).toMatchObject({ emailed: true });
  expect(outbox).toHaveLength(1);
  expect(outbox[0]).toMatchObject({
    to: 'jane@example.com',
    replyTo: { name: 'Ann Agent', address: agent.email },
  });
  expect(outbox[0]!.subject).toMatch(/^Sobre /);
  expect(outbox[0]!.text).toContain('Yes, <b>it is</b>.\nSee you!');
  expect(outbox[0]!.html).toContain('&lt;b>it is');
  const [lead] = await inboxOf(manager);
  expect(lead).toMatchObject({ status: 'contacted', replyCount: 1 });
  expect(lead!.replies).toMatchObject([{ senderName: 'Ann Agent' }]);
  expect((await prisma.lead.findUniqueOrThrow({ where: { id } })).firstRepliedAt).not.toBeNull();
  const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'lead.reply' } });
  expect(log).toMatchObject({ actorId: agent.id, entityId: id });
  expect(JSON.stringify(log)).not.toContain('See you');
});

it('máy chủ mail hỏng thì báo lỗi, không lưu và tin vẫn chờ trả lời', async () => {
  const { agent, id } = await setup();
  vi.spyOn(app.get(MailService), 'deliver').mockRejectedValueOnce(new Error('down'));
  const { body } = await reply(agent, id).expect(502);
  expect(body).toMatchObject({ error: { code: 'MAIL_FAILED' } });
  expect(await inboxOf(agent)).toMatchObject([{ status: 'new', replies: [] }]);
});

it('mail hỏng mà khách có tài khoản thì vẫn lưu, khách đọc được trên web', async () => {
  const { agent, id } = await setup();
  const down = () =>
    vi.spyOn(app.get(MailService), 'deliver').mockRejectedValueOnce(new Error('down'));
  // Email chưa xác minh thì chưa chắc là khách: vẫn báo lỗi.
  const jane = await createUser(app, { email: 'jane@example.com' });
  down();
  await reply(agent, id).expect(502);
  await prisma.user.update({ where: { id: jane.id }, data: { emailVerified: true } });
  down();
  const { body } = await reply(agent, id, 'Yes.').expect(201);
  expect(body.data).toMatchObject({ message: 'Yes.', emailed: false });
  expect(await inboxOf(agent)).toMatchObject([{ status: 'contacted', replyCount: 1 }]);
  const mine = await http().get('/api/v1/users/me/messages').set(jane.auth).expect(200);
  expect(mine.body.data).toMatchObject([{ replies: [{ message: 'Yes.' }] }]);
});

it('khách không có email thì 422, tin đã đóng thì vẫn đóng, lời trống thì 400', async () => {
  const { agent, id } = await setup({ email: null });
  await reply(agent, id).expect(422);
  await reply(agent, id, '   ').expect(400);
  await prisma.lead.update({ where: { id }, data: { email: 'j@example.com', status: 'closed' } });
  await reply(agent, id).expect(201);
  expect(await inboxOf(agent)).toMatchObject([{ status: 'closed', replyCount: 1 }]);
});

it('chỉ người lo khách này mới trả lời được', async () => {
  const { brokerageId, manager, id } = await setup();
  const colleague = await createUser(app, { role: 'AGENT', brokerageId });
  const other = await createBrokerage(app);
  const rival = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id });
  const buyer = await createUser(app);
  await http().post(`/api/v1/leads/${id}/replies`).send({ message: 'Hi' }).expect(401);
  await reply(buyer, id).expect(403);
  await reply(colleague, id).expect(404);
  await reply(rival, id).expect(404);
  expect(outbox).toHaveLength(0);
  expect(await inboxOf(rival)).toEqual([]);
  await reply(manager, id).expect(201);
});

describe('khách viết lại trên web', () => {
  const write = (user: User, id: string, message = 'Can we come on Sunday?') =>
    http().post(`/api/v1/users/me/messages/${id}/replies`).set(user.auth).send({ message });
  const answer = (user: User, id: string, body: object) =>
    http().put(`/api/v1/users/me/messages/${id}/visit`).set(user.auth).send(body);
  const asJane = () => createUser(app, { email: 'jane@example.com', emailVerified: true });

  it('agent thấy ngay trong hộp thư, tin lại chờ trả lời, và chỉ nhận một mail', async () => {
    const { agent, id } = await setup();
    const jane = await asJane();
    await reply(agent, id).expect(201);
    outbox.length = 0;
    const { body } = await write(jane, id).expect(201);
    expect(body.data).toMatchObject({ fromClient: true, senderName: null });
    await write(jane, id, 'Or Monday?').expect(201);
    await vi.waitFor(() => expect(outbox).toHaveLength(1));
    expect(outbox[0]).toMatchObject({ to: agent.email });
    expect(outbox[0]!.text).toContain(`/account/inbox/${id}`);
    expect(outbox[0]!.text).not.toMatch(/Sunday|Jane/i);
    const [lead] = await inboxOf(agent);
    expect(lead).toMatchObject({ status: 'new', replyCount: 3 });
    expect(lead!.replies.map(({ message, fromClient }) => [message, fromClient])).toEqual([
      ['Or Monday?', true],
      ['Can we come on Sunday?', true],
      [expect.any(String), false],
    ]);
    const bell = await http().get('/api/v1/notifications').set(agent.auth).expect(200);
    expect(bell.body.data).toContainEqual(
      expect.objectContaining({ kind: 'client_reply', leadId: id }),
    );
    expect(JSON.stringify(bell.body)).not.toMatch(/Sunday|Monday|Jane/);
    // Lời của chính mình không báo lại cho mình.
    const own = await http().get('/api/v1/notifications').set(jane.auth).expect(200);
    expect(own.body.data).toMatchObject([{ kind: 'agent_reply' }]);
  });

  it('tin đã đóng thì vẫn đóng, lời trống thì 400', async () => {
    const { agent, id } = await setup({ status: 'closed' });
    const jane = await asJane();
    await write(jane, id, '  ').expect(400);
    await write(jane, id).expect(201);
    expect(await inboxOf(agent)).toMatchObject([{ status: 'closed', replyCount: 1 }]);
  });

  it('chỉ viết và trả lời giờ hẹn được trong tin của mình', async () => {
    const { agent, id } = await setup();
    const other = await createUser(app, { emailVerified: true });
    const unverified = await createUser(app, { email: 'jane@example.com' });
    await http().post(`/api/v1/users/me/messages/${id}/replies`).send({ message: 'x' }).expect(401);
    for (const user of [other, unverified, agent]) {
      await write(user, id).expect(404);
      await answer(user, id, { reply: 'accepted' }).expect(400);
    }
    expect(await prisma.leadReply.count()).toBe(0);
  });

  it('đồng ý hoặc xin giờ khác không cần link, hết giờ hẹn thì thôi', async () => {
    const { agent, id } = await setup();
    const jane = await asJane();
    const setTour = (hours: number) =>
      prisma.lead.update({
        where: { id },
        data: {
          tourDate: new Date('2030-01-05'),
          tourPart: 'morning',
          tourStartsAt: new Date(Date.now() + hours * 3_600_000),
          tourTimeZone: 'America/Los_Angeles',
        },
      });
    await setTour(30);
    await answer(jane, id, { reply: 'waiting' }).expect(400);
    const { body } = await answer(jane, id, { reply: 'declined', note: 'After 5?' }).expect(200);
    expect(body.data).toMatchObject({ reply: 'declined', replyNote: 'After 5?' });
    await vi.waitFor(() => expect(outbox).toHaveLength(1));
    expect(await inboxOf(agent)).toMatchObject([{ tour: { reply: 'declined' } }]);
    await setTour(-1);
    await answer(jane, id, { reply: 'accepted' }).expect(400);
  });
});
