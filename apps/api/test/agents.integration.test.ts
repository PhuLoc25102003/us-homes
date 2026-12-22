import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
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
      { id, name: 'Ann', photoUrl: null, bio: 'About Ann', licenseNumber: 'L-1' },
    ]);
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
