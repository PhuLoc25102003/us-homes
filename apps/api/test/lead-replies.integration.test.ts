import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Lead } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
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
  await reply(agent, id).expect(201);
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
