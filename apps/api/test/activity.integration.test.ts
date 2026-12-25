import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

const webCache = { refresh: vi.fn() };
let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());
type User = Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  app = await createTestApp({}, {}, { webCache });
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  webCache.refresh.mockReset().mockResolvedValue(undefined);
  await resetDatabase(prisma);
});
afterAll(() => app.close());

async function createCompany() {
  const { id: brokerageId, name } = await createBrokerage(app);
  return {
    brokerageId,
    name,
    manager: await createUser(app, { role: 'BROKER_ADMIN', brokerageId, emailVerified: true }),
    agent: await createUser(app, { role: 'AGENT', brokerageId, emailVerified: true }),
  };
}

const activity = (user: User, query: object = {}) =>
  http().get('/api/v1/activity').query(query).set(user.auth);
const actionsOf = (body: { data: { action: string }[] }) => body.data.map(({ action }) => action);

it('sửa nhà lưu đúng trường đã đổi, giá trị cũ và mới; không đổi gì thì không ghi', async () => {
  const { manager, agent, brokerageId } = await createCompany();
  const home = await createListing(app, { agentId: agent.id, brokerageId, priceUsd: 500_000 });
  const patch = (body: object) =>
    http().patch(`/api/v1/listings/${home.id}`).set(agent.auth).send(body).expect(200);
  await patch({ priceUsd: 500_000, beds: home.beds });
  expect(await prisma.auditLog.count()).toBe(0);
  await patch({ priceUsd: 480_000, beds: home.beds, yearBuilt: 1990 });
  const { body } = await activity(manager).expect(200);
  expect(body.data).toEqual([
    {
      id: expect.any(String),
      action: 'listing.update',
      at: expect.any(String),
      actorName: agent.displayName,
      subject: { id: home.id, kind: 'home', label: home.addressLine, isDeleted: false },
      changes: [
        { field: 'priceUsd', from: 500_000, to: 480_000 },
        { field: 'yearBuilt', from: null, to: 1990 },
      ],
      edited: [],
      status: null,
      count: null,
      times: 1,
    },
  ]);
});

it('đặc điểm và phòng: chỉ ghi mục bị bỏ và mục mới thêm', async () => {
  const { manager, agent, brokerageId } = await createCompany();
  const home = await createListing(app, { agentId: agent.id, brokerageId });
  const patch = (body: object) =>
    http().patch(`/api/v1/listings/${home.id}`).set(agent.auth).send(body).expect(200);
  const kitchen = { kind: 'kitchen', level: 1, widthFt: 10, lengthFt: 12.5 };
  await patch({ features: ['pool', 'fireplace'], rooms: [kitchen] });
  // Gửi lại đúng như cũ, khác thứ tự: không phải là thay đổi.
  await patch({ features: ['fireplace', 'pool'], rooms: [kitchen] });
  expect(await prisma.auditLog.count()).toBe(1);
  await patch({ features: ['pool', 'deck'], rooms: [] });
  const bedroom = { ...kitchen, kind: 'bedroom' };
  await patch({ rooms: [bedroom] });
  await patch({ rooms: [bedroom, bedroom] });

  const { body } = await activity(manager).expect(200);
  expect(body.data.map(({ changes }: { changes: unknown }) => changes)).toEqual([
    [{ field: 'rooms', from: null, to: 'bedroom:1:10x12.5' }],
    [{ field: 'rooms', from: null, to: 'bedroom:1:10x12.5' }],
    [
      { field: 'features', from: 'fireplace', to: 'deck' },
      { field: 'rooms', from: 'kitchen:1:10x12.5', to: null },
    ],
    [
      { field: 'features', from: null, to: 'fireplace,pool' },
      { field: 'rooms', from: null, to: 'kitchen:1:10x12.5' },
    ],
  ]);
});

it('tạo nhà, thêm và bỏ lịch mở cửa đều có nhật ký', async () => {
  const { agent } = await createCompany();
  const created = await http()
    .post('/api/v1/listings')
    .set(agent.auth)
    .send({
      type: 'condo',
      priceUsd: 700_000,
      beds: 2,
      baths: 2,
      addressLine: '1 New St',
      city: 'San Jose',
      state: 'CA',
      postalCode: '95112',
      latitude: 37.3,
      longitude: -121.9,
    })
    .expect(201);
  const url = `/api/v1/listings/${created.body.data.id}`;
  const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  const visit = await http()
    .post(`${url}/open-houses`)
    .set(agent.auth)
    .send({ date, startTime: '13:00', endTime: '15:00', timeZone: 'America/Los_Angeles' })
    .expect(201);
  await http().delete(`${url}/open-houses/${visit.body.data.id}`).set(agent.auth).expect(204);
  const { body } = await http().get(`${url}/activity`).set(agent.auth).expect(200);
  expect(actionsOf(body)).toEqual([
    'listing.open-house.remove',
    'listing.open-house.add',
    'listing.create',
  ]);
});

it('quản lý B không thấy lịch sử của A; ADMIN thấy hết; ADMIN sửa hộ thì A vẫn thấy', async () => {
  const a = await createCompany();
  const b = await createCompany();
  const admin = await createUser(app, { role: 'ADMIN' });
  const home = await createListing(app, { agentId: a.agent.id, brokerageId: a.brokerageId });
  await http().patch(`/api/v1/listings/${home.id}`).set(admin.auth).send({ beds: 9 }).expect(200);
  expect((await activity(a.manager).expect(200)).body.data).toHaveLength(1);
  expect((await activity(admin).expect(200)).body.data).toHaveLength(1);
  expect((await activity(b.manager).expect(200)).body.data).toEqual([]);
  expect((await activity(b.manager, { personId: admin.id }).expect(200)).body.data).toEqual([]);
  const url = `/api/v1/listings/${home.id}/activity`;
  await http().get(url).expect(401);
  await http().get(url).set(b.manager.auth).expect(403);
  await http().get(url).set(b.agent.auth).expect(403);
  await http().get(url).set(a.agent.auth).expect(200);
});

it('quản lý có đường tới hồ sơ khách của công ty mình; ADMIN và công ty khác thì không', async () => {
  const a = await createCompany();
  const b = await createCompany();
  const home = await createListing(app, { agentId: a.agent.id, brokerageId: a.brokerageId });
  const lead = await prisma.lead.create({
    data: {
      listingId: home.id,
      brokerageId: a.brokerageId,
      name: 'Secret Buyer',
      email: 'secret@example.com',
    },
  });
  const log = (brokerageId: string) =>
    prisma.auditLog.create({
      data: { action: 'lead.update', entity: 'lead', entityId: lead.id, brokerageId },
    });
  await log(a.brokerageId);
  // Dòng ghi sai công ty cũng không lộ khách của công ty khác.
  await log(b.brokerageId);
  const subjectOf = async (user: User) => {
    const { body, text } = await activity(user).expect(200);
    expect(text).not.toMatch(/Secret|secret@/);
    return body.data[0].subject;
  };
  expect(await subjectOf(a.manager)).toEqual({
    id: lead.id,
    kind: 'client',
    label: home.addressLine,
    isDeleted: false,
  });
  expect(await subjectOf(b.manager)).toBeNull();
  expect(await subjectOf(await createUser(app, { role: 'ADMIN' }))).toBeNull();
});

it('khách 401; người mua và agent 403; quản lý chưa có công ty nhận danh sách trống', async () => {
  const { agent } = await createCompany();
  await http().get('/api/v1/activity').expect(401);
  await activity(agent).expect(403);
  await activity(await createUser(app)).expect(403);
  const lost = await createUser(app, { role: 'BROKER_ADMIN' });
  await prisma.auditLog.create({ data: { action: 'user.lock', entity: 'user' } });
  expect((await activity(lost).expect(200)).body.data).toEqual([]);
});

it('lọc theo nhóm và theo người, chia theo số trang; lượt xem chỉ hiện khi chọn', async () => {
  const { manager, agent, brokerageId } = await createCompany();
  const log = (action: string, actorId: string, entity = 'listing', entityId?: string) =>
    prisma.auditLog.create({ data: { action, actorId, brokerageId, entity, entityId } });
  await log('listing.create', agent.id);
  await log('lead.list', agent.id, 'lead');
  await log('staff.role', manager.id, 'user', agent.id);
  await log('lead.update', manager.id, 'lead', 'x');
  const list = async (query: object) =>
    actionsOf((await activity(manager, query).expect(200)).body);
  expect((await list({})).sort()).toEqual(['lead.update', 'listing.create', 'staff.role']);
  expect(await list({ type: 'views' })).toEqual(['lead.list']);
  expect(await list({ type: 'people' })).toEqual(['staff.role']);
  expect((await list({ personId: agent.id })).sort()).toEqual(['listing.create', 'staff.role']);
  const first = (await activity(manager, { limit: 2 }).expect(200)).body;
  expect(first.data).toHaveLength(2);
  expect(first.meta).toEqual({ page: 1, limit: 2, total: 3 });
  expect(await list({ limit: 2, page: 2 })).toHaveLength(1);
  await activity(manager, { type: 'nope' }).expect(400);
});

it('lọc việc quan trọng, theo thời gian; chỉ ADMIN lọc được theo công ty', async () => {
  const a = await createCompany();
  const b = await createCompany();
  const admin = await createUser(app, { role: 'ADMIN' });
  const log = (action: string, brokerageId: string, daysAgo = 0) =>
    prisma.auditLog.create({
      data: {
        action,
        brokerageId,
        entity: 'listing',
        createdAt: new Date(Date.now() - daysAgo * 86_400_000),
      },
    });
  await log('listing.update', a.brokerageId);
  await log('listing.delete', a.brokerageId, 10);
  await log('lead.export', b.brokerageId);
  const list = async (user: User, query: object) =>
    actionsOf((await activity(user, query).expect(200)).body);
  expect(await list(a.manager, { type: 'important' })).toEqual(['listing.delete']);
  expect(await list(a.manager, { days: 7 })).toEqual(['listing.update']);
  expect(await list(admin, { brokerageId: b.brokerageId })).toEqual(['lead.export']);
  // Quản lý gửi mã công ty khác thì vẫn chỉ thấy công ty mình.
  expect(await list(a.manager, { brokerageId: b.brokerageId, days: 7 })).toEqual([
    'listing.update',
  ]);
});

it('mở lại hộp thư trong một giờ thì cộng dồn; quá một giờ hoặc người khác thì thêm dòng', async () => {
  const { manager, agent } = await createCompany();
  const open = (user: User) => http().get('/api/v1/leads').set(user.auth).expect(200);
  const logs = () => prisma.auditLog.findMany({ where: { action: 'lead.list' } });
  for (let turn = 0; turn < 3; turn++) await open(agent);
  expect(await logs()).toMatchObject([{ actorId: agent.id, meta: { times: 3, count: 0 } }]);
  await open(manager);
  expect(await logs()).toHaveLength(2);
  await prisma.auditLog.updateMany({ data: { createdAt: new Date(Date.now() - 3_700_000) } });
  await open(agent);
  expect(await logs()).toHaveLength(3);
});

it('sửa khách thì nói đã sửa mục nào, không kèm nội dung ghi chú', async () => {
  const { manager, agent, brokerageId } = await createCompany();
  const home = await createListing(app, { agentId: agent.id, brokerageId });
  const lead = await prisma.lead.create({
    data: { listingId: home.id, brokerageId, assignedAgentId: agent.id, name: 'Ann' },
  });
  const patch = (body: object) =>
    http().patch(`/api/v1/leads/${lead.id}`).set(agent.auth).send(body).expect(200);
  await patch({ note: 'Secret note' });
  await patch({ status: 'contacted' });
  const { body, text } = await activity(manager).expect(200);
  expect(text).not.toContain('Secret note');
  expect(body.data).toMatchObject([
    { status: 'contacted', edited: [] },
    { status: null, edited: ['note'] },
  ]);
});
