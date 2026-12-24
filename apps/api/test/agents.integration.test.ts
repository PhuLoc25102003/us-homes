import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser } from './support/factories';

const webCache = { refresh: vi.fn() };
let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp({}, {}, { webCache });
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const publish = async (
  displayName: string,
  user: Parameters<typeof createUser>[1],
  isPublished = true,
) => {
  const { id } = await createUser(app, { displayName, role: 'AGENT', ...user });
  await prisma.agentProfile.create({
    data: { userId: id, bio: `About ${displayName}`, isPublished },
  });
  return id;
};

describe('GET /agents', () => {
  it('khách đọc được hồ sơ, không có email hay dữ liệu riêng', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const id = await publish('Ann', { brokerageId, licenseNumber: 'L-1' });
    const { body } = await http().get('/api/v1/agents').expect(200);
    expect(body.data).toEqual([
      {
        id,
        name: 'Ann',
        photoUrl: null,
        bio: 'About Ann',
        licenseNumber: 'L-1',
        homeCount: 0,
        areas: [],
        homePhotos: [],
      },
    ]);
  });

  it('tóm tắt chỉ tính nhà đang bán của chính agent đó', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const ann = await publish('Ann', { brokerageId });
    const bo = await publish('Bo', { brokerageId });
    const home = async (agentId: string, city: string, day: number, extra = {}) => {
      const { id } = await createListing(app, {
        agentId,
        city,
        listedAt: new Date(Date.UTC(2026, 0, day)),
        ...extra,
      });
      await prisma.listingPhoto.create({
        data: { listingId: id, url: `https://img.test/${city}-${day}.jpg`, position: 0 },
      });
    };
    await home(ann, 'Austin', 1);
    await home(ann, 'San Jose', 2);
    await home(ann, 'San Jose', 3);
    await home(ann, 'San Jose', 4);
    await home(ann, 'Miami', 5, { status: 'sold' });
    await home(ann, 'Miami', 6, { deletedAt: new Date() });
    await home(bo, 'Seattle', 7);

    const { body } = await http().get('/api/v1/agents').expect(200);
    const [first, second] = body.data as {
      homeCount: number;
      areas: { city: string }[];
      homePhotos: string[];
    }[];
    expect(first?.homeCount).toBe(4);
    expect(first?.areas.map(({ city }) => city)).toEqual(['San Jose', 'Austin']);
    expect(first?.homePhotos).toEqual(
      [4, 3, 2].map((day) => `https://img.test/San Jose-${day}.jpg`),
    );
    expect(second).toMatchObject({ homeCount: 1, homePhotos: ['https://img.test/Seattle-7.jpg'] });
  });

  it('bỏ hồ sơ chưa đăng, tài khoản đã xoá, người không còn là agent và người ngoài công ty', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    await publish('Shown', { brokerageId });
    await publish('Draft', { brokerageId }, false);
    await publish('Deleted', { brokerageId, deletedAt: new Date() });
    await publish('Buyer', { brokerageId, role: 'BUYER' });
    await publish('Outsider', {});
    await createUser(app, { displayName: 'No profile', role: 'AGENT', brokerageId });
    const { body } = await http().get('/api/v1/agents').expect(200);
    expect((body.data as { name: string }[]).map(({ name }) => name)).toEqual(['Shown']);
  });

  it('trang riêng chỉ có khi hồ sơ đã đăng, và trang nhà nêu tên theo cùng điều kiện', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const shown = await publish('Shown', { brokerageId, licenseNumber: 'L-1' });
    const hidden = [
      await publish('Draft', { brokerageId }, false),
      await publish('Deleted', { brokerageId, deletedAt: new Date() }),
      await publish('Buyer', { brokerageId, role: 'BUYER' }),
      await publish('Outsider', {}),
    ];
    const agentOf = async (agentId: string) => {
      const { id } = await createListing(app, { agentId });
      return (await http().get(`/api/v1/listings/${id}`).expect(200)).body.data.agent;
    };
    const { body } = await http().get(`/api/v1/agents/${shown}`).expect(200);
    expect(body.data).toMatchObject({ id: shown, name: 'Shown', bio: 'About Shown' });
    expect(await agentOf(shown)).toEqual({
      id: shown,
      displayName: 'Shown',
      licenseNumber: 'L-1',
      photoUrl: null,
    });
    for (const id of hidden) {
      await http().get(`/api/v1/agents/${id}`).expect(404);
      expect(await agentOf(id)).toBeNull();
    }
    await createListing(app, { agentId: shown, priceUsd: 900_000 });
    await createListing(app, { agentId: shown, priceUsd: 1, status: 'sold' });
    const { body: detail } = await http().get(`/api/v1/agents/${shown}`).expect(200);
    const totals = { homeCount: 2, minPriceUsd: 500_000, maxPriceUsd: 900_000 };
    expect(detail.data).toMatchObject(totals);
    // Danh sách agent và trang của từng người nói cùng số nhà, cùng các thành phố.
    const list = (await http().get('/api/v1/agents').expect(200)).body.data as { id: string }[];
    const summary = list.find(({ id }) => id === shown);
    expect(summary).toMatchObject({ homeCount: 2, areas: detail.data.areas });
    expect(detail.data.areas).not.toHaveLength(0);
    const homes = await http()
      .get('/api/v1/listings')
      .query({ agentId: shown, status: 'active' })
      .expect(200);
    expect(homes.body.data).toHaveLength(2);
  });

  it('phân trang không sót và không lặp, kể cả khi trùng tên', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    for (const name of ['Bo', 'Ann', 'Bo', 'Cy']) await publish(name, { brokerageId });
    const names: string[] = [];
    const ids = new Set<string>();
    let cursor: string | undefined;
    do {
      const { body } = await http().get('/api/v1/agents').query({ limit: 1, cursor }).expect(200);
      for (const agent of body.data as { id: string; name: string }[]) {
        names.push(agent.name);
        ids.add(agent.id);
      }
      cursor = (body.meta as { nextCursor: string | null }).nextCursor ?? undefined;
    } while (cursor && names.length < 10);
    expect(names).toEqual(['Ann', 'Bo', 'Bo', 'Cy']);
    expect(ids.size).toBe(4);
  });

  it('limit quá 50 trả 400', () => http().get('/api/v1/agents?limit=51').expect(400));
});

describe('/agents/me', () => {
  const URL = '/api/v1/agents/me';
  const PROFILE = { name: 'Ann Lee', licenseNumber: 'L-9', bio: 'Hi', isPublished: true };

  it('khách nhận 401, người mua và ADMIN nhận 403', async () => {
    await http().get(URL).expect(401);
    await http().put(URL).send(PROFILE).expect(401);
    for (const role of ['BUYER', 'ADMIN'] as const) {
      const user = await createUser(app, { role });
      await http().get(URL).set(user.auth).expect(403);
      await http().put(URL).set(user.auth).send(PROFILE).expect(403);
    }
  });

  it('chưa có hồ sơ vẫn đọc được, lưu xong hiện công khai và làm mới trang', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const agent = await createUser(app, { displayName: 'Ann', role: 'AGENT', brokerageId });
    const before = await http().get(URL).set(agent.auth).expect(200);
    expect(before.body.data).toEqual({
      name: 'Ann',
      licenseNumber: null,
      photoUrl: null,
      bio: '',
      isPublished: false,
      awayFrom: null,
      awayUntil: null,
      cover: null,
      awayWork: null,
      covering: [],
      canUploadPhoto: false,
    });
    webCache.refresh.mockClear();
    await http().put(URL).set(agent.auth).send(PROFILE).expect(200);
    expect(webCache.refresh).toHaveBeenCalledWith(['agents', 'listings']);
    const { body } = await http().get('/api/v1/agents').expect(200);
    expect(body.data).toMatchObject([
      { id: agent.id, name: 'Ann Lee', photoUrl: null, bio: 'Hi', licenseNumber: 'L-9' },
    ]);
    expect(await prisma.auditLog.count({ where: { action: 'agent.profile.update' } })).toBe(1);
  });

  it('B sửa hồ sơ không đụng tới A, kể cả khi gửi kèm id của A', async () => {
    const { id: brokerageId } = await createBrokerage(app);
    const a = await publish('Ann', { brokerageId });
    const b = await createUser(app, { role: 'AGENT', brokerageId });
    await http()
      .put(URL)
      .set(b.auth)
      .send({ ...PROFILE, id: a, userId: a })
      .expect(200);
    const { displayName, role } = await prisma.user.findUniqueOrThrow({ where: { id: a } });
    expect({ displayName, role }).toEqual({ displayName: 'Ann', role: 'AGENT' });
  });

  it('thiếu số giấy phép thì lưu nháp được nhưng không đăng được', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const send = (isPublished: boolean) =>
      http()
        .put(URL)
        .set(agent.auth)
        .send({ ...PROFILE, licenseNumber: ' ', isPublished });
    await send(true).expect(400);
    const { body } = await send(false).expect(200);
    expect(body.data.licenseNumber).toBeNull();
  });
});
