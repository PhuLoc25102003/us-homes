import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { AccessTokenService } from '../src/common/auth/access-token.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';

let app: NestFastifyApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

async function createAgent(email: string) {
  const user = await prisma.user.create({ data: { email, displayName: email, role: 'AGENT' } });
  return { user, token: await app.get(AccessTokenService).sign(user) };
}

it('agent B không sửa được listing của agent A', async () => {
  const a = await createAgent('a@example.com');
  const b = await createAgent('b@example.com');
  const listing = await prisma.listing.create({
    data: {
      agentId: a.user.id,
      type: 'condo',
      priceUsd: 500_000,
      beds: 2,
      baths: 1,
      addressLine: '1 Main St',
      city: 'San Jose',
      state: 'CA',
      postalCode: '95112',
      latitude: 37.3,
      longitude: -121.9,
    },
  });

  await request(app.getHttpServer())
    .patch(`/api/v1/listings/${listing.id}`)
    .set('authorization', `Bearer ${b.token}`)
    .send({ priceUsd: 1 })
    .expect(403);

  const after = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
  expect(after.priceUsd).toBe(500_000);
});

it('khách chưa đăng nhập không tạo được listing', async () => {
  await request(app.getHttpServer()).post('/api/v1/listings').send({}).expect(401);
});

it('người mua không tạo được listing', async () => {
  const buyer = await prisma.user.create({
    data: { email: 'buyer@example.com', displayName: 'Buyer', role: 'BUYER' },
  });
  await request(app.getHttpServer())
    .post('/api/v1/listings')
    .set('authorization', `Bearer ${await app.get(AccessTokenService).sign(buyer)}`)
    .send({})
    .expect(403);
});
