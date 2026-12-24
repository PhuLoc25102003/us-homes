import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { isoDay, type Overview } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser, freshIp } from './support/factories';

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

/** Công ty có hai agent và một quản lý, nhà đứng tên `ann`. */
async function company(autoAssign: boolean) {
  const { id: brokerageId } = await createBrokerage(app);
  await prisma.brokerage.update({ where: { id: brokerageId }, data: { autoAssign } });
  const ann = await createUser(app, { role: 'AGENT', brokerageId });
  const ben = await createUser(app, { role: 'AGENT', brokerageId });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
  const listing = await createListing(app, { agentId: ann.id, brokerageId });
  return { brokerageId, ann, ben, manager, listing };
}

const away = (id: string, days: number, from: number | null = null) =>
  prisma.user.update({
    where: { id },
    data: {
      awayFrom: from === null ? null : new Date(isoDay(from)),
      awayUntil: new Date(isoDay(days)),
    },
  });

/** Khách gửi tin. Trả người được giao và người nhận mail. */
async function ask(listingId: string) {
  outbox.length = 0;
  const { body } = await http()
    .post('/api/v1/leads')
    .set(freshIp())
    .send({ listingId, name: 'Jane', email: 'jane@example.com' })
    .expect(202);
  const { id } = (body as { data: { id: string } }).data;
  const lead = await prisma.lead.findUniqueOrThrow({ where: { id } });
  return { id, agentId: lead.assignedAgentId, mailed: outbox.map(({ to }) => to) };
}

describe('tự giao khách mới', () => {
  it('agent của nhà đang đi làm thì luôn nhận khách của mình', async () => {
    const { ann, listing } = await company(true);
    await ask(listing.id);
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id, mailed: [ann.email] });
  });

  it('agent của nhà nghỉ thì giao người khác, hết ngày nghỉ thì về lại', async () => {
    const { ann, ben, listing } = await company(true);
    await away(ann.id, 3);
    expect(await ask(listing.id)).toMatchObject({ agentId: ben.id, mailed: [ben.email] });
    await away(ann.id, -3);
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id });
  });

  it('kỳ nghỉ chưa tới thì vẫn nhận khách, đã bắt đầu thì thôi', async () => {
    const { ann, ben, listing, brokerageId } = await company(true);
    await away(ann.id, 9, 5);
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id });
    // Người sắp nghỉ vẫn được chia nhà chưa có agent.
    await prisma.user.update({ where: { id: ben.id }, data: { lockedAt: new Date() } });
    const open = await createListing(app, { brokerageId });
    expect(await ask(open.id)).toMatchObject({ agentId: ann.id });
    await prisma.user.update({ where: { id: ben.id }, data: { lockedAt: null } });
    await away(ann.id, 9, -2);
    expect(await ask(listing.id)).toMatchObject({ agentId: ben.id });
  });

  it('không bật thì khách vẫn đứng tên agent, quản lý nhận mail để chia', async () => {
    const { ann, manager, listing } = await company(false);
    await away(ann.id, 3);
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id, mailed: [manager.email] });
  });

  it('nhà chưa có agent thì giao người ít khách chưa đóng nhất, bằng nhau thì lần lượt', async () => {
    const { ann, ben, brokerageId } = await company(true);
    const listing = await createListing(app, { brokerageId });
    const busy = { listingId: listing.id, brokerageId, assignedAgentId: ann.id, name: 'Old' };
    await prisma.lead.createMany({ data: [busy, busy, { ...busy, status: 'closed' }] });
    const picked = [];
    for (let turn = 0; turn < 4; turn += 1) picked.push((await ask(listing.id)).agentId);
    expect(picked).toEqual([ben.id, ben.id, ann.id, ben.id]);
  });

  it('bỏ qua người khoá, chưa bật xác thực hai lớp, và công ty khác', async () => {
    const { ann, ben, manager, listing } = await company(true);
    await company(true);
    await away(ann.id, 3);
    await prisma.user.update({ where: { id: ben.id }, data: { mfaEnabled: false } });
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id, mailed: [manager.email] });
    await prisma.user.update({
      where: { id: ben.id },
      data: { mfaEnabled: true, lockedAt: new Date() },
    });
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id });
  });

  it('chủ nhà muốn bán cũng được giao', async () => {
    const { ann, ben, listing } = await company(true);
    await ask(listing.id);
    outbox.length = 0;
    await http()
      .post('/api/v1/seller-requests')
      .set(freshIp())
      .send({ address: '1 Elm St', phone: '4085550100', contactConsent: true, consentText: 'ok' })
      .expect(202);
    expect(await prisma.sellerRequest.findFirst()).toMatchObject({ assignedAgentId: ben.id });
    expect(outbox.map(({ to }) => to)).toEqual([ben.email]);
    expect(ann.id).not.toBe(ben.id);
  });
});

describe('báo nghỉ', () => {
  const setOwn = (user: User, until: string | null) =>
    http().put('/api/v1/agents/me/away').set(user.auth).send({ until });
  const setFor = (id: string, user: User, until: string | null = isoDay(5)) =>
    http().put(`/api/v1/agents/staff/${id}/away`).set(user.auth).send({ until });

  it('khách 401; người mua 403; agent và quản lý công ty khác không đổi được của người khác', async () => {
    const { ann, ben } = await company(false);
    const other = await company(false);
    await http().put('/api/v1/agents/me/away').send({ until: null }).expect(401);
    await http().put(`/api/v1/agents/staff/${ann.id}/away`).send({ until: null }).expect(401);
    await setOwn(await createUser(app), isoDay(5)).expect(403);
    await setFor(ann.id, ben).expect(403);
    await setFor(ann.id, other.manager).expect(403);
    expect(await prisma.user.findUnique({ where: { id: ann.id } })).toMatchObject({
      awayUntil: null,
    });
  });

  it('agent tự báo, quản lý báo hộ và xoá; có AuditLog; ngày sai thì 400', async () => {
    const { ann, manager } = await company(false);
    const profile = async () =>
      (await http().get('/api/v1/agents/me').set(ann.auth).expect(200)).body.data.awayUntil;
    await setOwn(ann, isoDay(-9)).expect(400);
    await setOwn(ann, isoDay(400)).expect(400);
    await setOwn(ann, isoDay(5)).expect(204);
    expect(await profile()).toBe(isoDay(5));
    await setFor(ann.id, manager, isoDay(7)).expect(204);
    const { body } = await http()
      .get(`/api/v1/agents/staff/${ann.id}`)
      .set(manager.auth)
      .expect(200);
    expect(body.data.awayUntil).toBe(isoDay(7));
    await setFor(ann.id, manager, null).expect(204);
    expect(await profile()).toBeNull();
    const logs = await prisma.auditLog.findMany({
      where: { action: 'staff.away' },
      orderBy: { createdAt: 'asc' },
    });
    expect(logs.map(({ actorId }) => actorId)).toEqual([ann.id, manager.id, manager.id]);
    expect(logs[1]?.meta).toEqual({
      changes: [{ field: 'awayUntil', from: isoDay(5), to: isoDay(7) }],
    });
  });
});

describe('kỳ nghỉ nhiều ngày', () => {
  it('hẹn trước được, sửa được, đi làm lại thì xoá cả hai ngày; ngày cuối trước ngày đầu thì 400', async () => {
    const { ann } = await company(false);
    const set = (from: string | null, until: string | null) =>
      http().put('/api/v1/agents/me/away').set(ann.auth).send({ from, until });
    const saved = async () => {
      const { body } = await http().get('/api/v1/agents/me').set(ann.auth).expect(200);
      const { awayFrom, awayUntil } = (
        body as { data: { awayFrom: string | null; awayUntil: string | null } }
      ).data;
      return [awayFrom, awayUntil];
    };
    await set(isoDay(8), isoDay(5)).expect(400);
    await set(isoDay(5), isoDay(8)).expect(204);
    expect(await saved()).toEqual([isoDay(5), isoDay(8)]);
    // Đã bắt đầu thì không còn là kỳ nghỉ sắp tới.
    await set(isoDay(-3), isoDay(8)).expect(204);
    expect(await saved()).toEqual([null, isoDay(8)]);
    await set(null, null).expect(204);
    expect(await saved()).toEqual([null, null]);
    const [first] = await prisma.auditLog.findMany({
      where: { action: 'staff.away' },
      orderBy: { createdAt: 'asc' },
    });
    expect(first?.meta).toEqual({
      changes: [
        { field: 'awayFrom', from: null, to: isoDay(5) },
        { field: 'awayUntil', from: null, to: isoDay(8) },
      ],
    });
  });
});

describe('kết quả của khách', () => {
  const patch = (id: string, user: User, body: object) =>
    http().patch(`/api/v1/leads/${id}`).set(user.auth).send(body);
  const results = async (user: User) => {
    const { body } = await http().get('/api/v1/leads/overview').set(user.auth).expect(200);
    return (body as { data: Overview }).data.results;
  };

  it('chọn kết quả thì tin đóng; mở lại thì xoá; chỉ đếm trong phạm vi của mình', async () => {
    const { ann, ben, manager, listing } = await company(false);
    const outsider = (await company(false)).manager;
    const [first, second, third] = [
      await ask(listing.id),
      await ask(listing.id),
      await ask(listing.id),
    ];
    await patch(first.id, ben, { outcome: 'bought' }).expect(404);
    await patch(first.id, outsider, { outcome: 'bought' }).expect(404);
    await patch(first.id, ann, { outcome: 'won' }).expect(400);
    await patch(first.id, ann, { outcome: 'bought', status: 'new' }).expect(400);

    const { body } = await patch(first.id, ann, { outcome: 'price' }).expect(200);
    expect(body.data).toMatchObject({ status: 'closed', outcome: 'price' });
    await patch(second.id, ann, { status: 'closed', outcome: 'price' }).expect(200);
    await patch(third.id, ann, { status: 'closed' }).expect(200);
    const counts = [
      { outcome: 'price', count: 2 },
      { outcome: null, count: 1 },
    ];
    expect(await results(ann)).toEqual(counts);
    expect(await results(manager)).toEqual(counts);
    expect(await results(ben)).toEqual([]);
    expect(await results(outsider)).toEqual([]);

    // Đổi kết quả không đổi lúc đóng.
    const closedAt = async () =>
      (await prisma.lead.findUniqueOrThrow({ where: { id: first.id } })).closedAt;
    const before = await closedAt();
    await patch(first.id, ann, { outcome: 'bought' }).expect(200);
    expect(await closedAt()).toEqual(before);

    const reopened = await patch(first.id, ann, { status: 'contacted' }).expect(200);
    expect(reopened.body.data).toMatchObject({ status: 'contacted', outcome: null });
    expect(await closedAt()).toBeNull();
    expect(await results(ann)).toHaveLength(2);
  });

  it('khách đóng đã lâu không tính', async () => {
    const { ann, brokerageId, listing } = await company(false);
    await prisma.lead.create({
      data: {
        listingId: listing.id,
        brokerageId,
        assignedAgentId: ann.id,
        name: 'Old',
        status: 'closed',
        outcome: 'bought',
        closedAt: new Date(isoDay(-100)),
      },
    });
    expect(await results(ann)).toEqual([]);
  });
});
