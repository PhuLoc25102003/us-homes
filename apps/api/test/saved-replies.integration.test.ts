import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MAX_SAVED_REPLIES, type SavedReply } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;
const URL = '/api/v1/saved-replies';
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const add = (user: User, text: string) => http().post(URL).set(user.auth).send({ text });
const listOf = async (user: User) =>
  ((await http().get(URL).set(user.auth).expect(200)).body as { data: SavedReply[] }).data;

async function setup() {
  const { id: brokerageId } = await createBrokerage(app);
  const ann = await createUser(app, { role: 'AGENT', brokerageId });
  const manager = await createUser(app, { role: 'BROKER_ADMIN', brokerageId });
  return { ann, manager };
}

it('chưa đăng nhập thì 401, người mua thì 403', async () => {
  await http().get(URL).expect(401);
  const buyer = await createUser(app, { role: 'BUYER' });
  await http().get(URL).set(buyer.auth).expect(403);
  await add(buyer, 'Hi').expect(403);
});

it('lưu, xem câu mới trước và không thêm câu trùng', async () => {
  const { ann } = await setup();
  await add(ann, '  Hi {firstName}  ').expect(201);
  await add(ann, 'See you at {address}').expect(201);
  await add(ann, 'Hi {firstName}').expect(201);
  expect((await listOf(ann)).map(({ text }) => text)).toEqual([
    'See you at {address}',
    'Hi {firstName}',
  ]);
  await add(ann, '   ').expect(400);
});

it('người khác không đọc hay xoá được, kể cả quản lý', async () => {
  const { ann, manager } = await setup();
  await add(ann, 'Mine').expect(201);
  const [mine] = await listOf(ann);
  expect(await listOf(manager)).toEqual([]);
  const remove = (user: User) =>
    http().delete(`${URL}/${mine!.id}`).set({ cookie: user.auth.cookie, origin: user.auth.origin });
  await remove(manager).expect(404);
  await remove(ann).expect(204);
  expect(await listOf(ann)).toEqual([]);
});

it('đủ số câu thì không lưu thêm', async () => {
  const { ann } = await setup();
  await prisma.savedReply.createMany({
    data: Array.from({ length: MAX_SAVED_REPLIES }, (_, index) => ({
      userId: ann.id,
      text: `Text ${index}`,
    })),
  });
  const { body } = await add(ann, 'One more').expect(409);
  expect(body).toMatchObject({ error: { code: 'CONFLICT' } });
});
