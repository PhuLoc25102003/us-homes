import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MAX_CALENDAR_ITEMS, type CalendarDay, type CalendarItem } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const TODAY = '2030-06-10';
const at = (day: string) => new Date(day);

/** Ngày 10: gọi lại quá hạn, buổi xem 14:30, buổi sáng chưa chốt giờ, mở cửa 21:00 giờ California, một ghi chú. */
async function setup() {
  const { id: brokerageId } = await createBrokerage(app);
  const ann = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ann' });
  const ben = await createUser(app, { role: 'AGENT', brokerageId, displayName: 'Ben' });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
  const listing = await createListing(app, { agentId: ann.id, brokerageId });
  const lead = { listingId: listing.id, brokerageId, assignedAgentId: ann.id };
  await prisma.lead.createMany({
    data: [
      { ...lead, name: 'Late call', remindOn: at('2030-06-07') },
      {
        ...lead,
        name: 'Set time',
        tourDate: at(TODAY),
        tourPart: 'afternoon',
        tourStartsAt: new Date('2030-06-10T21:30:00Z'),
        tourTimeZone: 'America/Los_Angeles',
      },
      { ...lead, name: 'Morning', tourDate: at(TODAY), tourPart: 'morning' },
      { ...lead, name: 'Cancelled', tourDate: at(TODAY), tourPart: 'morning', status: 'closed' },
      { ...lead, name: 'Done', tourDate: at('2030-06-08'), tourPart: 'evening', status: 'closed' },
    ],
  });
  // Đã sang ngày 11 theo UTC nhưng vẫn là tối ngày 10 ở California.
  await prisma.openHouse.create({
    data: {
      listingId: listing.id,
      startsAt: new Date('2030-06-11T04:00:00Z'),
      endsAt: new Date('2030-06-11T06:00:00Z'),
      timeZone: 'America/Los_Angeles',
    },
  });
  return { brokerageId, listing, ann, ben, manager };
}

const dayOf = async (user: User, day = TODAY, query: object = {}) =>
  (
    (
      await http()
        .get('/api/v1/calendar')
        .query({ day, today: TODAY, ...query })
        .set(user.auth)
        .expect(200)
    ).body as { data: { items: CalendarItem[]; isCut: boolean } }
  ).data;
const titles = async (...args: Parameters<typeof dayOf>) =>
  (await dayOf(...args)).items.map(({ title }) => title);
const daysOf = async (user: User, query: object = {}) =>
  (
    (
      await http()
        .get('/api/v1/calendar/days')
        .query({ from: '2030-06-01', to: '2030-07-05', today: TODAY, ...query })
        .set(user.auth)
        .expect(200)
    ).body as { data: CalendarDay[] }
  ).data;
const countsOf = async (...args: Parameters<typeof daysOf>) =>
  (await daysOf(...args)).map(({ day, count }) => ({ day, count }));
const addNote = (user: User, body: object) =>
  http().post('/api/v1/calendar/notes').set(user.auth).send(body);

it('xếp việc trong ngày theo giờ, dồn cuộc gọi quá hạn về hôm nay', async () => {
  const { ann, listing } = await setup();
  await addNote(ann, { day: TODAY, time: '12:15', text: 'Pick up keys' }).expect(201);
  expect(await titles(ann)).toEqual([
    'Late call',
    'Morning',
    'Pick up keys',
    'Set time',
    `${listing.addressLine}, ${listing.city}`,
  ]);
  expect(await titles(ann, '2030-06-07')).toEqual([]);
  expect(await titles(ann, '2030-06-08')).toEqual(['Done']);
  expect(await countsOf(ann)).toEqual([
    { day: '2030-06-08', count: 1 },
    { day: TODAY, count: 5 },
  ]);
  const [past, now] = await daysOf(ann);
  expect(past!.items).toMatchObject([{ kind: 'visit', title: 'Done' }]);
  expect(now!.items.map(({ title }) => title)).toEqual(['Late call', 'Morning', 'Pick up keys']);
  const { items } = await dayOf(ann);
  expect(items[3]).toMatchObject({ kind: 'visit', reply: 'waiting', agentName: 'Ann' });
  // Ngày không có khách thì không ghi.
  expect(
    await prisma.auditLog.findMany({ where: { action: 'lead.list', actorId: ann.id } }),
  ).toMatchObject([{ meta: { times: 5 } }]);
});

it('quản lý thấy cả công ty và lọc theo người; người công ty khác không thấy gì', async () => {
  const { ann, ben, manager } = await setup();
  expect(await titles(manager)).toHaveLength(4);
  expect(await titles(manager, TODAY, { agentId: ann.id })).toHaveLength(4);
  expect(await titles(manager, TODAY, { agentId: ben.id })).toEqual([]);
  expect(await titles(ben)).toEqual([]);
  const other = await createBrokerage(app);
  const rival = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id });
  expect(await titles(rival, TODAY, { agentId: ann.id })).toEqual([]);
  expect(await daysOf(rival)).toEqual([]);
});

it('nghỉ thì hiện ở lịch của mình và của quản lý, không hiện với đồng nghiệp', async () => {
  const { ann, ben, manager } = await setup();
  await prisma.user.update({
    where: { id: ann.id },
    data: { awayFrom: at('2030-06-20'), awayUntil: at('2030-06-22') },
  });
  expect(await dayOf(ann, '2030-06-21')).toMatchObject({ items: [{ kind: 'timeOff' }] });
  expect(await titles(manager, '2030-06-21')).toEqual(['Ann']);
  expect(await titles(ben, '2030-06-21')).toEqual([]);
  expect(await titles(manager, '2030-06-23')).toEqual([]);
  const off = (await daysOf(manager)).filter(({ items }) =>
    items.some(({ kind }) => kind === 'timeOff'),
  );
  expect(off.map(({ day }) => day)).toEqual(['2030-06-20', '2030-06-21', '2030-06-22']);
  expect(await countsOf(ben)).toEqual([]);
});

it('ghi chú chỉ người viết thấy và xoá được', async () => {
  const { ann, manager } = await setup();
  const { body } = await addNote(ann, { day: '2030-06-15', text: ' Dentist ' }).expect(201);
  const { id } = (body as { data: { id: string } }).data;
  expect(await titles(ann, '2030-06-15')).toEqual(['Dentist']);
  expect(await titles(manager, '2030-06-15')).toEqual([]);
  expect((await countsOf(manager)).map(({ day }) => day)).not.toContain('2030-06-15');
  const remove = (user: User) =>
    http()
      .delete(`/api/v1/calendar/notes/${id}`)
      .set({ cookie: user.auth.cookie, origin: user.auth.origin });
  await remove(manager).expect(404);
  await remove(ann).expect(204);
  expect(await titles(ann, '2030-06-15')).toEqual([]);
});

it('nhiều việc quá thì cắt và báo', async () => {
  const { ann, brokerageId, listing } = await setup();
  await prisma.lead.createMany({
    data: Array.from({ length: MAX_CALENDAR_ITEMS + 5 }, (_, index) => ({
      listingId: listing.id,
      brokerageId,
      assignedAgentId: ann.id,
      name: `Client ${index}`,
      tourDate: at('2030-06-12'),
      tourPart: 'morning' as const,
    })),
  });
  const { items, isCut } = await dayOf(ann, '2030-06-12');
  expect(items).toHaveLength(MAX_CALENDAR_ITEMS);
  expect(isCut).toBe(true);
  expect(await countsOf(ann)).toContainEqual({ day: '2030-06-12', count: MAX_CALENDAR_ITEMS + 5 });
  expect((await daysOf(ann)).find(({ day }) => day === '2030-06-12')!.items).toHaveLength(3);
});

it('từ chối khách vãng lai, người mua, khoảng ngày quá dài và ghi chú trống', async () => {
  const { ann } = await setup();
  const buyer = await createUser(app);
  await http().get('/api/v1/calendar').query({ day: TODAY, today: TODAY }).expect(401);
  await http()
    .get('/api/v1/calendar')
    .query({ day: TODAY, today: TODAY })
    .set(buyer.auth)
    .expect(403);
  await addNote(buyer, { day: TODAY, text: 'Hi' }).expect(403);
  await http()
    .get('/api/v1/calendar/days')
    .query({ from: '2030-01-01', to: '2030-12-31', today: TODAY })
    .set(ann.auth)
    .expect(400);
  await addNote(ann, { day: TODAY, text: ' ' }).expect(400);
  await addNote(ann, { day: TODAY, time: '25:00', text: 'x' }).expect(400);
});
