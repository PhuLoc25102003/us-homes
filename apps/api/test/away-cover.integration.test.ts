import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { isoDay, type AgentProfile, type Lead } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createLinkToken } from '../src/common/base/link-token';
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

/** Công ty có hai agent và một quản lý, nhà và một khách cũ đứng tên `ann`. */
async function company(autoAssign = false) {
  const { id: brokerageId } = await createBrokerage(app);
  await prisma.brokerage.update({ where: { id: brokerageId }, data: { autoAssign } });
  const ann = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann' });
  const ben = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ben' });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
  const listing = await createListing(app, { agentId: ann.id, brokerageId });
  const lead = await prisma.lead.create({
    data: { listingId: listing.id, brokerageId, assignedAgentId: ann.id, name: 'Old client' },
  });
  return { brokerageId, ann, ben, manager, listing, lead };
}

const setAway = (user: User, body: object) =>
  http().put('/api/v1/agents/me/away').set(user.auth).send(body);
/** Nghỉ từ hôm nay, năm ngày, `cover` trực thay. */
const leave = (user: User, cover: User | null, until = isoDay(5)) =>
  setAway(user, { until, coverId: cover?.id ?? null });

async function ask(listingId: string, body: object = {}) {
  outbox.length = 0;
  const sent = await http()
    .post('/api/v1/leads')
    .set(freshIp())
    .send({ listingId, name: 'Jane', email: 'jane@example.com', ...body })
    .expect(202);
  const { id, agentName } = (sent.body as { data: { id: string; agentName: string | null } }).data;
  const lead = await prisma.lead.findUniqueOrThrow({ where: { id } });
  return { agentName, agentId: lead.assignedAgentId, mailed: outbox.map(({ to }) => to) };
}

const profileOf = async (user: User) =>
  (
    (await http().get('/api/v1/agents/me').set(user.auth).expect(200)).body as {
      data: AgentProfile;
    }
  ).data;
const leadsOf = async (user: User) =>
  ((await http().get('/api/v1/leads').set(user.auth).expect(200)).body as { data: Lead[] }).data;

describe('chọn người trực thay', () => {
  it('lưu, báo cho người được chọn, ghi AuditLog, đi làm lại thì bỏ', async () => {
    const { ann, ben } = await company();
    await leave(ann, ben).expect(204);
    expect(outbox.map(({ to }) => to)).toEqual([ben.email]);
    expect(await profileOf(ann)).toMatchObject({ cover: { id: ben.id, name: 'Ben' } });
    expect((await profileOf(ben)).covering).toEqual([
      { id: ann.id, name: 'Ann', awayUntil: isoDay(5) },
    ]);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'staff.away' } });
    expect(log.meta).toEqual({
      changes: [
        { field: 'awayUntil', from: null, to: isoDay(5) },
        { field: 'awayCover', from: null, to: 'Ben' },
      ],
    });
    await setAway(ann, { until: null, coverId: ben.id }).expect(204);
    expect(await profileOf(ann)).toMatchObject({ cover: null, awayWork: null });
    expect((await profileOf(ben)).covering).toEqual([]);
  });

  it('không chọn được chính mình, người công ty khác, người mua hay người bị khoá', async () => {
    const { ann, ben, manager } = await company();
    const other = await company();
    await leave(ann, ann).expect(422);
    await leave(ann, other.ben).expect(422);
    await leave(ann, await createUser(app)).expect(422);
    await prisma.user.update({ where: { id: ben.id }, data: { lockedAt: new Date() } });
    await leave(ann, ben).expect(422);
    await http()
      .put(`/api/v1/agents/staff/${ann.id}/away`)
      .set(manager.auth)
      .send({ until: isoDay(5), coverId: other.ben.id })
      .expect(422);
    expect(await profileOf(ann)).toMatchObject({ awayUntil: null, cover: null });
  });

  it('danh sách đồng nghiệp: khách 401, người mua 403, chỉ người cùng công ty, không có email', async () => {
    const { ann, ben, manager } = await company();
    await company();
    await leave(ben, null).expect(204);
    const path = '/api/v1/agents/me/colleagues';
    await http().get(path).expect(401);
    await http()
      .get(path)
      .set((await createUser(app)).auth)
      .expect(403);
    const { body } = await http().get(path).set(ann.auth).expect(200);
    const people = (body as { data: { id: string; awayUntil: string | null }[] }).data;
    expect(people.map(({ id }) => id).sort()).toEqual([ben.id, manager.id].sort());
    expect(people.find(({ id }) => id === ben.id)?.awayUntil).toBe(isoDay(5));
    expect(JSON.stringify(body)).not.toContain('@example.com');
  });

  it('đếm buổi xem nhà và việc gọi lại rơi vào kỳ nghỉ', async () => {
    const { ann, brokerageId, listing, manager } = await company();
    const base = { listingId: listing.id, brokerageId, assignedAgentId: ann.id, name: 'C' };
    const day = (days: number) => new Date(isoDay(days));
    await prisma.lead.createMany({
      data: [
        { ...base, tourDate: day(3), tourPart: 'morning' },
        { ...base, tourDate: day(3), tourPart: 'morning', status: 'closed' },
        { ...base, tourDate: day(20), tourPart: 'morning' },
        { ...base, remindOn: day(5) },
      ],
    });
    await prisma.sellerRequest.create({
      data: {
        brokerageId,
        assignedAgentId: ann.id,
        address: '1 Elm St',
        phone: '4085550100',
        remindOn: day(2),
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '127.0.0.1',
      },
    });
    await setAway(ann, { from: isoDay(2), until: isoDay(5) }).expect(204);
    expect((await profileOf(ann)).awayWork).toEqual({ visits: 1, callBacks: 2 });
    const { body } = await http()
      .get(`/api/v1/agents/staff/${ann.id}`)
      .set(manager.auth)
      .expect(200);
    expect(body.data.awayWork).toEqual({ visits: 1, callBacks: 2 });
  });
});

describe('khách mới', () => {
  it('tới người trực thay, kể cả khi công ty bật tự chia', async () => {
    const { ann, manager, listing } = await company(true);
    await leave(ann, manager).expect(204);
    expect(await ask(listing.id)).toMatchObject({ agentId: manager.id, mailed: [manager.email] });
  });

  it('ngày xem nhà rơi vào kỳ nghỉ thì tới người trực thay, ngày khác thì vẫn của agent', async () => {
    const { ann, ben, listing } = await company();
    await setAway(ann, { from: isoDay(4), until: isoDay(8), coverId: ben.id }).expect(204);
    const visit = (days: number) => ({ tourDate: isoDay(days), tourPart: 'morning' });
    expect(await ask(listing.id, visit(5))).toMatchObject({ agentId: ben.id });
    expect(await ask(listing.id, visit(2))).toMatchObject({ agentId: ann.id });
    expect(await ask(listing.id)).toMatchObject({ agentId: ann.id, mailed: [ann.email] });
  });

  it('người trực thay cũng nghỉ, bị khoá hay đã rời công ty thì theo cách chia cũ', async () => {
    const { ann, ben, manager, listing } = await company();
    await leave(ann, ben).expect(204);
    const fallback = { agentId: ann.id, mailed: [manager.email] };
    await leave(ben, null).expect(204);
    expect(await ask(listing.id)).toMatchObject(fallback);
    await leave(ben, null, isoDay(0)).expect(204);
    await setAway(ben, { until: null }).expect(204);
    await prisma.user.update({ where: { id: ben.id }, data: { lockedAt: new Date() } });
    expect(await ask(listing.id)).toMatchObject(fallback);
    await prisma.user.update({ where: { id: ben.id }, data: { lockedAt: null } });
    expect(await ask(listing.id)).toMatchObject({ agentId: ben.id });
    const { id: brokerageId } = await createBrokerage(app);
    await prisma.user.update({ where: { id: ben.id }, data: { brokerageId } });
    expect(await ask(listing.id)).toMatchObject(fallback);
  });

  it('khách chỉ thấy tên người có hồ sơ công khai', async () => {
    const { ann, ben, listing } = await company();
    expect((await ask(listing.id)).agentName).toBeNull();
    await prisma.agentProfile.create({ data: { userId: ben.id, isPublished: true } });
    await leave(ann, ben).expect(204);
    expect((await ask(listing.id)).agentName).toBe('Ben');
  });
});

describe('khách đang có', () => {
  it('người trực thay thấy và ghi chú được trong kỳ nghỉ, khách vẫn đứng tên agent', async () => {
    const { ann, ben, lead } = await company();
    const patch = () =>
      http().patch(`/api/v1/leads/${lead.id}`).set(ben.auth).send({ note: 'Called back' });
    expect(await leadsOf(ben)).toEqual([]);
    await patch().expect(404);
    await leave(ann, ben).expect(204);
    expect(await leadsOf(ben)).toMatchObject([{ id: lead.id, agent: { id: ann.id } }]);
    await patch().expect(200);
    expect(await prisma.lead.findUnique({ where: { id: lead.id } })).toMatchObject({
      assignedAgentId: ann.id,
      note: 'Called back',
    });
    await setAway(ann, { until: null }).expect(204);
    expect(await leadsOf(ben)).toEqual([]);
    await patch().expect(404);
  });

  it('kỳ nghỉ chưa tới, đã qua, hoặc người trực đổi công ty thì không thấy khách', async () => {
    const { ann, ben } = await company();
    await setAway(ann, { from: isoDay(4), until: isoDay(8), coverId: ben.id }).expect(204);
    expect(await leadsOf(ben)).toEqual([]);
    const days = (awayFrom: Date | null, awayUntil: Date) =>
      prisma.user.update({ where: { id: ann.id }, data: { awayFrom, awayUntil } });
    await days(null, new Date(isoDay(-3)));
    expect(await leadsOf(ben)).toEqual([]);
    await days(null, new Date(isoDay(3)));
    expect(await leadsOf(ben)).toHaveLength(1);
    const { id: brokerageId } = await createBrokerage(app);
    await prisma.user.update({ where: { id: ben.id }, data: { brokerageId } });
    expect(await leadsOf(ben)).toEqual([]);
  });

  it('đồng nghiệp không trực thay thì không thấy gì', async () => {
    const { ann, ben, brokerageId } = await company();
    const cat = await createUser(app, { role: 'AGENT', brokerageId });
    await leave(ann, ben).expect(204);
    expect(await leadsOf(cat)).toEqual([]);
    expect(await leadsOf(ben)).toHaveLength(1);
  });

  it('yêu cầu bán nhà của người nghỉ: người trực thấy, nhưng không lấy về được', async () => {
    const { ann, ben, brokerageId } = await company();
    const { id } = await prisma.sellerRequest.create({
      data: {
        brokerageId,
        assignedAgentId: ann.id,
        address: '1 Elm St',
        phone: '4085550100',
        consentText: 'ok',
        consentAt: new Date(),
        consentIp: '127.0.0.1',
      },
    });
    const count = async () =>
      (await http().get('/api/v1/seller-requests').set(ben.auth).expect(200)).body.data.length;
    expect(await count()).toBe(0);
    await leave(ann, ben).expect(204);
    expect(await count()).toBe(1);
    await http()
      .put(`/api/v1/seller-requests/${id}/agent`)
      .set(ben.auth)
      .send({ agentId: ben.id })
      .expect(404);
  });

  it('khách trả lời giờ hẹn: mail tới agent và người trực, không có người trực thì tới quản lý', async () => {
    const { ann, ben, manager, lead } = await company();
    const startsAt = new Date(Date.now() + 3 * 86_400_000);
    const day = new Date(startsAt.toISOString().slice(0, 10));
    const mailedAfterReply = async (note: string) => {
      const { token, tokenHash } = createLinkToken();
      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          tourDate: day,
          tourPart: 'morning',
          tourStartsAt: startsAt,
          tourTimeZone: 'America/Los_Angeles',
          tourTokenHash: tokenHash,
        },
      });
      outbox.length = 0;
      await http()
        .post('/api/v1/visit/reply')
        .set(freshIp())
        .send({ token, reply: 'accepted', note })
        .expect(200);
      return outbox.map(({ to }) => to).sort();
    };
    await leave(ann, ben).expect(204);
    expect(await mailedAfterReply('a')).toEqual([ann.email, ben.email].sort());
    await leave(ann, null).expect(204);
    expect(await mailedAfterReply('b')).toEqual([ann.email, manager.email].sort());
    await setAway(ann, { until: null }).expect(204);
    expect(await mailedAfterReply('c')).toEqual([ann.email]);
  });
});

it('gỡ nhân viên thì họ không còn trực thay cho ai', async () => {
  const { ann, ben, manager } = await company();
  await leave(ann, ben).expect(204);
  await http()
    .post(`/api/v1/agents/staff/${ben.id}/remove`)
    .set(manager.auth)
    .send({ transferToId: ann.id })
    .expect(204);
  expect(await prisma.user.findUnique({ where: { id: ann.id } })).toMatchObject({
    awayCoverId: null,
  });
});
