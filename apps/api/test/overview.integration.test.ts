import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { isoDay, OVERVIEW_ROWS, OVERVIEW_WEEKS, type Overview } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

type Auth = { cookie: string; origin: string };
const overview = async (auth: Auth) =>
  (await http().get('/api/v1/leads/overview').set(auth).expect(200)).body.data as Overview;
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const DAY = 24 * 60;

async function company() {
  const { id: brokerageId } = await createBrokerage(app);
  const manager = await createUser(app, {
    role: 'BROKER_ADMIN',
    brokerageId,
    displayName: 'Manager',
  });
  const agent = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann' });
  const other = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Bob' });
  const { id: listingId } = await createListing(app, { brokerageId, agentId: agent.id });
  const lead = (data: Partial<Prisma.LeadUncheckedCreateInput> = {}) =>
    prisma.lead.create({
      data: {
        listingId,
        brokerageId,
        assignedAgentId: agent.id,
        name: 'Secret Client',
        email: 'client@example.com',
        ...data,
      },
    });
  return { brokerageId, listingId, manager, agent, other, lead };
}

describe('GET /leads/overview', () => {
  it('khách nhận 401, người mua và ADMIN nhận 403', async () => {
    await http().get('/api/v1/leads/overview').expect(401);
    for (const role of ['BUYER', 'ADMIN'] as const) {
      const { auth } = await createUser(app, { role });
      await http().get('/api/v1/leads/overview').set(auth).expect(403);
    }
  });

  it('quản lý thấy cả công ty, agent chỉ thấy số của mình, công ty khác không thấy gì', async () => {
    const a = await company();
    const b = await company();
    await a.lead();
    await a.lead({ status: 'contacted' });
    await a.lead({ assignedAgentId: a.other.id });
    await a.lead({ assignedAgentId: a.other.id });
    await a.lead({ assignedAgentId: null });
    await a.lead({ status: 'closed' });
    await prisma.sellerRequest.create({
      data: {
        brokerageId: a.brokerageId,
        address: '1 Secret St',
        phone: '+14085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '127.0.0.1',
        assignedAgentId: a.other.id,
      },
    });

    const all = await overview(a.manager.auth);
    expect(all.weeks).toHaveLength(OVERVIEW_WEEKS);
    expect(all.weeks.at(-1)).toMatchObject({ buyers: 6, sellers: 1 });
    expect(all.agents).toEqual({
      count: 4,
      top: [
        { person: null, waiting: 1, contacted: 0 },
        { person: { id: a.other.id, name: 'Bob' }, waiting: 2, contacted: 0 },
        { person: { id: a.agent.id, name: 'Ann' }, waiting: 1, contacted: 1 },
        { person: { id: a.manager.id, name: 'Manager' }, waiting: 0, contacted: 0 },
      ],
    });
    expect(JSON.stringify(all)).not.toMatch(/Secret|client@/);

    const mine = await overview(a.agent.auth);
    expect(mine.weeks.at(-1)).toMatchObject({ buyers: 3, sellers: 0 });
    expect(mine.agents).toBeNull();

    const outside = await overview(b.manager.auth);
    expect(outside.weeks.every(({ buyers, sellers }) => buyers + sellers === 0)).toBe(true);
    expect(outside.agents!.top.map(({ person }) => person?.id)).not.toContain(a.agent.id);
  });

  it('công ty đông người thì chỉ nêu vài người, khách chưa có ai phụ trách không bị cắt', async () => {
    const { brokerageId, manager, lead } = await company();
    for (let index = 0; index < OVERVIEW_ROWS; index++) {
      const { id } = await createUser(app, { role: 'AGENT', brokerageId });
      await lead({ assignedAgentId: id });
      await lead({ assignedAgentId: id });
    }
    await lead({ assignedAgentId: null });
    const { agents } = await overview(manager.auth);
    expect(agents!.count).toBe(OVERVIEW_ROWS + 4);
    expect(agents!.top.map(({ waiting }) => waiting)).toEqual([1, 2, 2, 2, 2]);
    expect(agents!.top[0]!.person).toBeNull();
  });

  it('khách đi tới đâu và lượt xem nhà: agent chỉ thấy của mình', async () => {
    const { manager, agent, other, lead, listingId, brokerageId } = await company();
    const stranger = await company();
    const toured = { status: 'contacted' as const, tourStartsAt: minutesAgo(DAY) };
    await lead();
    await lead(toured);
    await lead({ status: 'closed', outcome: 'bought', tourStartsAt: minutesAgo(DAY) });
    await lead({ createdAt: minutesAgo(100 * DAY), status: 'closed', outcome: 'bought' });
    await lead({ ...toured, assignedAgentId: other.id });
    const { id: otherHome } = await createListing(app, { brokerageId, agentId: other.id });
    const day = new Date(isoDay(0));
    await prisma.listingViewDay.createMany({
      data: [
        { listingId, day, count: 4 },
        { listingId: otherHome, day, count: 3 },
        { listingId: stranger.listingId, day, count: 50 },
      ],
    });

    const mine = await overview(agent.auth);
    expect(mine.funnel).toEqual({ wrote: 3, answered: 2, toured: 2, bought: 1 });
    expect(mine.weeks.at(-1)!.views).toBe(4);
    const all = await overview(manager.auth);
    expect(all.funnel).toEqual({ wrote: 4, answered: 3, toured: 3, bought: 1 });
    expect(all.weeks.at(-1)!.views).toBe(7);
  });

  it('tuần cũ nhất đứng đầu, tin cũ hơn thì không đếm', async () => {
    const { manager, lead } = await company();
    const { weeks } = await overview(manager.auth);
    const oldest = new Date(weeks[0]!.start);
    expect(oldest.getUTCDay()).toBe(1);
    await lead({ createdAt: oldest });
    await lead({ createdAt: new Date(oldest.getTime() - 1) });
    const after = await overview(manager.auth);
    expect(after.weeks.map(({ buyers }) => buyers)).toEqual([1, ...Array(11).fill(0)]);
  });

  it('chỉ đếm buổi hẹn trong bảy ngày tới, chưa đóng', async () => {
    const { agent, lead } = await company();
    const tour = (offset: number, status: 'new' | 'closed' = 'new') =>
      lead({ tourDate: new Date(isoDay(offset)), tourPart: 'morning', status });
    await Promise.all([tour(-3), tour(2), tour(5), tour(3, 'closed'), tour(20)]);
    expect((await overview(agent.auth)).upcomingTours).toBe(2);
  });

  it('thời gian trả lời: ghi một lần khi rời trạng thái mới, lấy trung vị trong 30 ngày', async () => {
    const { agent, lead } = await company();
    expect((await overview(agent.auth)).medianReplyMinutes).toBeNull();
    const replied = (minutes: number, createdAt = minutesAgo(DAY)) =>
      lead({
        createdAt,
        firstRepliedAt: new Date(createdAt.getTime() + minutes * 60_000),
        status: 'contacted',
      });
    await Promise.all([replied(10), replied(30), replied(900), replied(5, minutesAgo(40 * DAY))]);
    expect((await overview(agent.auth)).medianReplyMinutes).toBeCloseTo(30);

    const { id } = await lead();
    const old = await lead({ status: 'contacted' });
    const patch = (leadId: string, body: object) =>
      http().patch(`/api/v1/leads/${leadId}`).set(agent.auth).send(body).expect(200);
    const repliedAt = async (leadId: string) =>
      (await prisma.lead.findUniqueOrThrow({ where: { id: leadId } })).firstRepliedAt;
    await patch(id, { note: 'Call tomorrow' });
    expect(await repliedAt(id)).toBeNull();
    await patch(id, { status: 'contacted' });
    const first = await repliedAt(id);
    expect(first).not.toBeNull();
    await patch(id, { status: 'new' });
    await patch(id, { status: 'closed' });
    expect(await repliedAt(id)).toEqual(first);
    // Tin đã trả lời từ trước khi có cột này: không bịa ra thời điểm.
    await patch(old.id, { status: 'closed' });
    expect(await repliedAt(old.id)).toBeNull();
  });
});
