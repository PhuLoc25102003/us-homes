import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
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

type User = Awaited<ReturnType<typeof createUser>>;

async function createCompany(name: string) {
  const brokerage = await createBrokerage(app);
  const staff = (role: 'AGENT' | 'BROKER_ADMIN', displayName: string) =>
    createUser(app, { role, displayName, brokerageId: brokerage.id });
  return {
    brokerage,
    manager: await staff('BROKER_ADMIN', `Manager ${name}`),
    agent: await staff('AGENT', `Agent ${name}`),
    other: await staff('AGENT', `Other ${name}`),
  };
}

const put = (path: string, user: User, agentId: string | null) =>
  http().put(`/api/v1/${path}/agent`).set(user.auth).send({ agentId });
const lastLog = () => prisma.auditLog.findFirst({ orderBy: { createdAt: 'desc' } });

const createLead = (listingId: string, data: { brokerageId?: string; assignedAgentId?: string }) =>
  prisma.lead.create({
    data: { listingId, name: 'Pat', email: 'pat@example.com', ...data },
  });
const createRequest = (brokerageId: string, assignedAgentId?: string) =>
  prisma.sellerRequest.create({
    data: {
      brokerageId,
      assignedAgentId,
      address: '1 Seller St',
      phone: '+14085550100',
      consentText: 'ok',
      consentAt: new Date(),
      consentIp: '10.0.0.1',
    },
  });

const HOME = {
  type: 'condo',
  priceUsd: 500_000,
  beds: 2,
  baths: 1,
  addressLine: '9 New St',
  city: 'San Jose',
  state: 'CA',
  postalCode: '95112',
  latitude: 37.3,
  longitude: -121.9,
};
const createHome = (user: User, agentId?: string) =>
  http()
    .post('/api/v1/listings')
    .set(user.auth)
    .send({ ...HOME, agentId });

describe('danh sách người nhận việc', () => {
  it('quản lý thấy người đang hoạt động của công ty mình, ADMIN thấy mọi công ty', async () => {
    const [a, b] = [await createCompany('A'), await createCompany('B')];
    await prisma.user.update({ where: { id: a.other.id }, data: { lockedAt: new Date() } });
    const admin = await createUser(app, { role: 'ADMIN' });
    const list = async (user: User) => {
      const { body } = await http().get('/api/v1/brokerages/assignees').set(user.auth).expect(200);
      expect(JSON.stringify(body)).not.toContain('@example.com');
      return body.data.map(({ name }: { name: string }) => name);
    };
    expect(await list(a.manager)).toEqual(['Agent A', 'Manager A']);
    expect(await list(admin)).toEqual(['Agent A', 'Agent B', 'Manager A', 'Manager B', 'Other B']);
    await http().get('/api/v1/brokerages/assignees').expect(401);
    await http().get('/api/v1/brokerages/assignees').set(b.agent.auth).expect(403);
  });
});

describe('người đứng tên nhà mới', () => {
  it('ADMIN phải chọn người; nhà và nhật ký về công ty của người đó', async () => {
    const { brokerage, agent } = await createCompany('A');
    const admin = await createUser(app, { role: 'ADMIN' });
    await createHome(admin).expect(422);
    await createHome(admin, admin.id).expect(422);
    expect(await prisma.listing.count()).toBe(0);

    const { body } = await createHome(admin, agent.id).expect(201);
    expect(await prisma.listing.findUnique({ where: { id: body.data.id } })).toMatchObject({
      agentId: agent.id,
      brokerageId: brokerage.id,
      listingBrokerageName: brokerage.name,
    });
    expect(await lastLog()).toMatchObject({
      action: 'listing.create',
      actorId: admin.id,
      brokerageId: brokerage.id,
    });
  });

  it('quản lý chọn được người của mình, không chọn được người công ty khác; agent chỉ đứng tên mình', async () => {
    const [a, b] = [await createCompany('A'), await createCompany('B')];
    const { body } = await createHome(a.manager, a.agent.id).expect(201);
    const home = await prisma.listing.findUniqueOrThrow({ where: { id: body.data.id } });
    expect(home.agentId).toBe(a.agent.id);
    await createHome(a.manager, b.agent.id).expect(422);
    await createHome(a.agent, a.other.id).expect(403);
    await createHome(a.agent, a.agent.id).expect(201);
  });
});

describe('đổi agent của nhà', () => {
  it('quản lý đổi được, khách cũ ở lại, có ghi người cũ và người mới', async () => {
    const { brokerage, manager, agent, other } = await createCompany('A');
    const owner = { brokerageId: brokerage.id, agentId: agent.id };
    const home = await createListing(app, owner);
    const lead = await createLead(home.id, {
      brokerageId: brokerage.id,
      assignedAgentId: agent.id,
    });
    await put(`listings/${home.id}`, manager, other.id).expect(204);

    const { body } = await http()
      .get(`/api/v1/listings/managed/${home.id}`)
      .set(manager.auth)
      .expect(200);
    expect(body.data).toMatchObject({
      brokerageId: brokerage.id,
      assignedAgent: { id: other.id, name: 'Other A' },
    });
    expect(await prisma.lead.findUnique({ where: { id: lead.id } })).toMatchObject({
      assignedAgentId: agent.id,
    });
    expect(await lastLog()).toMatchObject({
      action: 'listing.assign',
      meta: { changes: [{ field: 'agent', from: 'Agent A', to: 'Other A' }] },
    });
    // Chọn lại đúng người đang phụ trách thì không ghi thêm.
    await put(`listings/${home.id}`, manager, other.id).expect(204);
    expect(await prisma.auditLog.count({ where: { action: 'listing.assign' } })).toBe(1);
  });

  it('nhà chưa có công ty: về công ty của người nhận, kèm khách chưa ai đọc được', async () => {
    const { brokerage, agent } = await createCompany('A');
    const admin = await createUser(app, { role: 'ADMIN' });
    const loner = await createUser(app, { role: 'AGENT' });
    const home = await createListing(app, { agentId: admin.id });
    const stuck = await createLead(home.id, { assignedAgentId: admin.id });
    const read = await createLead(home.id, { assignedAgentId: loner.id });
    await put(`listings/${home.id}`, admin, agent.id).expect(204);

    const owner = { brokerageId: brokerage.id };
    expect(await prisma.listing.findUnique({ where: { id: home.id } })).toMatchObject({
      ...owner,
      agentId: agent.id,
      listingBrokerageName: brokerage.name,
    });
    expect(await prisma.lead.findUnique({ where: { id: stuck.id } })).toMatchObject({
      ...owner,
      assignedAgentId: agent.id,
    });
    // Khách này đã có agent đọc được nên ở nguyên.
    expect(await prisma.lead.findUnique({ where: { id: read.id } })).toMatchObject({
      brokerageId: null,
      assignedAgentId: loner.id,
    });
  });

  it('không đụng được nhà của công ty khác, không giao cho người công ty khác', async () => {
    const [a, b] = [await createCompany('A'), await createCompany('B')];
    const admin = await createUser(app, { role: 'ADMIN' });
    const owner = { brokerageId: a.brokerage.id, agentId: a.agent.id };
    const home = await createListing(app, owner);
    const path = `listings/${home.id}`;
    await put(path, b.manager, b.agent.id).expect(403);
    await put(path, a.manager, b.agent.id).expect(422);
    // Nhà đã có công ty thì ADMIN cũng không chuyển sang công ty khác.
    await put(path, admin, b.agent.id).expect(422);
    await put(path, a.agent, a.other.id).expect(403);
    await http().put(`/api/v1/${path}/agent`).send({ agentId: a.other.id }).expect(401);
    expect(await prisma.listing.findUnique({ where: { id: home.id } })).toMatchObject(owner);
  });
});

describe('chuyển khách', () => {
  it('người nhận thấy khách và nhận mail, người cũ không thấy nữa', async () => {
    const { brokerage, manager, agent, other } = await createCompany('A');
    const home = await createListing(app, { brokerageId: brokerage.id, agentId: agent.id });
    const lead = await createLead(home.id, {
      brokerageId: brokerage.id,
      assignedAgentId: agent.id,
    });
    const listOf = async (user: User) =>
      (await http().get('/api/v1/leads').set(user.auth).expect(200)).body.data;
    expect(await listOf(manager)).toMatchObject([{ agent: { id: agent.id, name: 'Agent A' } }]);

    await put(`leads/${lead.id}`, manager, other.id).expect(204);
    expect(await listOf(agent)).toEqual([]);
    expect(await listOf(other)).toMatchObject([{ id: lead.id, agent: { id: other.id } }]);
    expect(outbox.map(({ to }) => to)).toEqual([other.email]);
    expect(JSON.stringify(outbox)).not.toContain('pat@example.com');
    const log = await prisma.auditLog.findFirst({ where: { action: 'lead.assign' } });
    expect(log?.meta).toEqual({ changes: [{ field: 'agent', from: 'Agent A', to: 'Other A' }] });
  });

  it('chỉ trong công ty của mình', async () => {
    const [a, b] = [await createCompany('A'), await createCompany('B')];
    const home = await createListing(app, { brokerageId: a.brokerage.id, agentId: a.agent.id });
    const lead = await createLead(home.id, {
      brokerageId: a.brokerage.id,
      assignedAgentId: a.agent.id,
    });
    const path = `leads/${lead.id}`;
    const admin = await createUser(app, { role: 'ADMIN' });
    await put(path, b.manager, b.agent.id).expect(404);
    await put(path, a.manager, b.agent.id).expect(422);
    await put(path, a.agent, a.other.id).expect(403);
    await put(path, admin, a.other.id).expect(403);
    await http().put(`/api/v1/${path}/agent`).send({ agentId: a.other.id }).expect(401);
    expect(await prisma.lead.findUnique({ where: { id: lead.id } })).toMatchObject({
      assignedAgentId: a.agent.id,
    });
  });
});

describe('nhận yêu cầu bán nhà', () => {
  const URL = '/api/v1/seller-requests';
  const listOf = async (user: User) =>
    (await http().get(URL).set(user.auth).expect(200)).body.data as { id: string }[];

  it('agent nhận thì agent khác không thấy, không sửa được; trả lại thì ai cũng thấy', async () => {
    const { brokerage, manager, agent, other } = await createCompany('A');
    const { id } = await createRequest(brokerage.id);
    expect(await listOf(other)).toMatchObject([{ id, agent: null }]);
    await put(`seller-requests/${id}`, agent, agent.id).expect(204);

    expect(await listOf(other)).toEqual([]);
    expect(await listOf(agent)).toMatchObject([{ agent: { id: agent.id } }]);
    expect(await listOf(manager)).toMatchObject([{ agent: { name: 'Agent A' } }]);
    await http().patch(`${URL}/${id}`).set(other.auth).send({ status: 'closed' }).expect(404);
    await put(`seller-requests/${id}`, other, other.id).expect(404);
    const counts = await http().get('/api/v1/leads/counts').set(other.auth).expect(200);
    expect(counts.body.data.sellerRequests).toBe(0);

    await put(`seller-requests/${id}`, agent, null).expect(204);
    expect(await listOf(other)).toHaveLength(1);
    expect(outbox).toEqual([]);
  });

  it('hai agent cùng nhận một lúc thì chỉ một người được', async () => {
    const { brokerage, agent, other } = await createCompany('A');
    const { id } = await createRequest(brokerage.id);
    const results = await Promise.all(
      [agent, other].map((user) => put(`seller-requests/${id}`, user, user.id)),
    );
    expect(results.map(({ status }) => status).sort()).toEqual([204, 404]);
  });

  it('quản lý giao cho người khác thì người đó nhận mail, có ghi nhật ký', async () => {
    const { brokerage, manager, agent, other } = await createCompany('A');
    const { id } = await createRequest(brokerage.id, agent.id);
    await put(`seller-requests/${id}`, manager, other.id).expect(204);
    expect(outbox.map(({ to }) => to)).toEqual([other.email]);
    const { body } = await http().get('/api/v1/activity').set(manager.auth).expect(200);
    expect(body.data).toMatchObject([
      {
        action: 'seller-request.assign',
        changes: [{ field: 'agent', from: 'Agent A', to: 'Other A' }],
      },
    ]);
  });

  it('chỉ trong công ty của mình; agent không giao cho người khác', async () => {
    const [a, b] = [await createCompany('A'), await createCompany('B')];
    const { id } = await createRequest(a.brokerage.id);
    const path = `seller-requests/${id}`;
    await put(path, b.agent, b.agent.id).expect(404);
    await put(path, b.manager, b.agent.id).expect(404);
    await put(path, a.manager, b.agent.id).expect(422);
    await put(path, a.agent, a.other.id).expect(403);
    await put(path, await createUser(app), null).expect(403);
    await http().put(`/api/v1/${path}/agent`).send({ agentId: null }).expect(401);
    expect(await prisma.sellerRequest.findUnique({ where: { id } })).toMatchObject({
      assignedAgentId: null,
    });
  });

  it('gỡ một người thì yêu cầu của họ sang người nhận', async () => {
    const { brokerage, manager, agent, other } = await createCompany('A');
    const { id } = await createRequest(brokerage.id, agent.id);
    await http()
      .post(`/api/v1/agents/staff/${agent.id}/remove`)
      .set(manager.auth)
      .send({ transferToId: other.id })
      .expect(204);
    expect(await prisma.sellerRequest.findUnique({ where: { id } })).toMatchObject({
      assignedAgentId: other.id,
    });
  });
});
