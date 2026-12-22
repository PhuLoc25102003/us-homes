import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const site = async () => (await http().get('/api/v1/brokerages/site').expect(200)).body as unknown;

describe('GET /brokerages/site', () => {
  it('trả công ty duy nhất, không lộ id', async () => {
    const { name } = await createBrokerage(app);
    expect(await site()).toEqual({ data: { name, licenseNumber: null, licenseState: null } });
  });

  it('chưa có công ty, hoặc có nhiều mà chưa cấu hình, thì trả null chứ không đoán', async () => {
    expect(await site()).toEqual({ data: null });
    await createBrokerage(app);
    await createBrokerage(app);
    expect(await site()).toEqual({ data: null });
  });
});
