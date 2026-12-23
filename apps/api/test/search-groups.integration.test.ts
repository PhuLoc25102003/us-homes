import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { SEARCH_GROUP_MAX } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

type Auth = { cookie: string; origin: string };

let app: NestFastifyApplication;
let prisma: PrismaService;
const http = () => request(app.getHttpServer());
const URL = '/api/v1/search-group';

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const person = (displayName: string) => createUser(app, { displayName });
const invite = async (auth: Auth): Promise<string> =>
  (await http().post(`${URL}/invite`).set(auth).expect(201)).body.data.token;
const join = (auth: Auth, token: string) => http().post(`${URL}/join`).set(auth).send({ token });
const save = (auth: Auth, id: string) =>
  http().put(`/api/v1/saved-homes/${id}`).set(auth).expect(204);
const members = async (auth: Auth) =>
  (await http().get(URL).set(auth).expect(200)).body.data?.members ?? null;
const homes = async (auth: Auth, query = '') =>
  (await http().get(`${URL}/homes${query}`).set(auth).expect(200)).body as {
    data: { id: string; savedBy: { name: string; isMe: boolean }[] }[];
    meta: { page: number; total: number };
  };

describe('search-group', () => {
  it('khách nhận 401', async () => {
    await http().get(URL).expect(401);
    await http().get(`${URL}/homes`).expect(401);
    await http().post(`${URL}/invite`).expect(401);
    await http().post(`${URL}/offer`).send({ token: 'x' }).expect(401);
    await http().post(`${URL}/join`).send({ token: 'x' }).expect(401);
    await http().delete(URL).expect(401);
  });

  it('nhà cả hai cùng lưu đứng đầu, ghi rõ ai lưu, không lộ ghi chú và email', async () => {
    const [ann, ben] = [await person('Ann'), await person('Ben')];
    const [both, onlyBen] = [await createListing(app), await createListing(app)];
    await save(ann.auth, both.id);
    await save(ben.auth, both.id);
    await save(ben.auth, onlyBen.id);
    await http()
      .put(`/api/v1/saved-homes/${onlyBen.id}/note`)
      .set(ben.auth)
      .send({ note: 'Secret thought' })
      .expect(204);

    const token = await invite(ann.auth);
    const offer = await http().post(`${URL}/offer`).set(ben.auth).send({ token }).expect(200);
    expect(offer.body.data).toEqual({ names: ['Ann'] });
    await join(ben.auth, token).expect(204);

    expect(await members(ann.auth)).toEqual([
      { name: 'Ann', isMe: true },
      { name: 'Ben', isMe: false },
    ]);
    const seen = await homes(ann.auth);
    expect(seen.data.map(({ id, savedBy }) => [id, savedBy])).toEqual([
      [
        both.id,
        [
          { name: 'Ann', isMe: true },
          { name: 'Ben', isMe: false },
        ],
      ],
      [onlyBen.id, [{ name: 'Ben', isMe: false }]],
    ]);
    expect(seen.meta.total).toBe(2);
    expect(JSON.stringify(seen)).not.toMatch(/Secret thought|example\.com|rating|checks/);
  });

  it('người ngoài nhóm không thấy gì, kể cả khi đang ở nhóm khác', async () => {
    const [ann, ben, eve, dan] = [
      await person('Ann'),
      await person('Ben'),
      await person('Eve'),
      await person('Dan'),
    ];
    const home = await createListing(app);
    await save(ann.auth, home.id);
    await join(ben.auth, await invite(ann.auth)).expect(204);

    expect(await members(eve.auth)).toBeNull();
    expect((await homes(eve.auth)).data).toEqual([]);
    await join(dan.auth, await invite(eve.auth)).expect(204);
    expect((await homes(eve.auth)).data).toEqual([]);
    expect(await members(eve.auth)).toHaveLength(2);
  });

  it('link chỉ dùng một lần, link mới thay link cũ, hết hạn thì thôi', async () => {
    const [ann, ben, eve] = [await person('Ann'), await person('Ben'), await person('Eve')];
    const old = await invite(ann.auth);
    const token = await invite(ann.auth);
    for (const wrong of [old, 'made-up']) {
      const { body } = await join(ben.auth, wrong).expect(400);
      expect(body.error.code).toBe('LINK_INVALID');
    }
    await join(ben.auth, token).expect(204);
    await join(eve.auth, token).expect(400);

    const late = await invite(ann.auth);
    await prisma.searchGroup.updateMany({ data: { inviteExpiresAt: new Date(Date.now() - 1) } });
    await http().post(`${URL}/offer`).set(eve.auth).send({ token: late }).expect(400);
    await join(eve.auth, late).expect(400);
    // Database chỉ giữ mã đã băm.
    const [group] = await prisma.searchGroup.findMany();
    expect(group?.inviteHash).not.toBe(late);
  });

  it('hai người mở cùng một link cùng lúc thì chỉ một người vào được', async () => {
    const [ann, ben, eve] = [await person('Ann'), await person('Ben'), await person('Eve')];
    const token = await invite(ann.auth);
    const results = await Promise.all([join(ben.auth, token), join(eve.auth, token)]);
    expect(results.map(({ status }) => status).sort()).toEqual([204, 400]);
    expect(await members(ann.auth)).toHaveLength(2);
  });

  it('đang ở nhóm có người khác thì không vào nhóm nữa; nhóm chỉ có mình thì bỏ', async () => {
    const [ann, ben, eve] = [await person('Ann'), await person('Ben'), await person('Eve')];
    await join(ben.auth, await invite(ann.auth)).expect(204);
    const token = await invite(eve.auth);
    await join(ben.auth, token).expect(409);
    await join(eve.auth, token).expect(409);
    // Eve chỉ có một mình nên vào được nhóm của Ann, link bị từ chối vẫn dùng được.
    await join(eve.auth, await invite(ann.auth)).expect(204);
    expect(await members(eve.auth)).toHaveLength(3);
    expect(await prisma.searchGroup.count()).toBe(1);
  });

  it('nhóm đủ người thì không nhận thêm', async () => {
    const ann = await person('Ann');
    for (let count = 1; count < SEARCH_GROUP_MAX; count += 1) {
      await join((await person(`P${count}`)).auth, await invite(ann.auth)).expect(204);
    }
    await join((await person('Late')).auth, await invite(ann.auth)).expect(422);
    expect(await members(ann.auth)).toHaveLength(SEARCH_GROUP_MAX);
  });

  it('rời nhóm: hai bên hết thấy nhau, link đang mở bị huỷ, nhà đã lưu còn nguyên', async () => {
    const [ann, ben, eve] = [await person('Ann'), await person('Ben'), await person('Eve')];
    const [hers, his] = [await createListing(app), await createListing(app)];
    await save(ann.auth, hers.id);
    await save(ben.auth, his.id);
    await join(ben.auth, await invite(ann.auth)).expect(204);
    const open = await invite(ben.auth);

    await http().delete(URL).set(ben.auth).expect(204);
    await http().delete(URL).set(ben.auth).expect(204);
    expect(await members(ben.auth)).toBeNull();
    expect((await homes(ben.auth)).data).toEqual([]);
    expect((await homes(ann.auth)).data.map(({ id }) => id)).toEqual([hers.id]);
    await join(eve.auth, open).expect(400);
    const mine = await http().get('/api/v1/saved-homes').set(ben.auth).expect(200);
    expect(mine.body.data).toHaveLength(1);

    await http().delete(URL).set(ann.auth).expect(204);
    expect(await prisma.searchGroup.count()).toBe(0);
  });

  it('chia trang, bỏ nhà đã gỡ và người đã xoá tài khoản', async () => {
    const [ann, ben] = [await person('Ann'), await person('Ben')];
    await join(ben.auth, await invite(ann.auth)).expect(204);
    for (let count = 0; count < 3; count += 1) await save(ann.auth, (await createListing(app)).id);
    const gone = await createListing(app);
    await save(ann.auth, gone.id);
    await prisma.listing.update({ where: { id: gone.id }, data: { deletedAt: new Date() } });
    await save(ben.auth, (await createListing(app)).id);

    const [first, second] = [
      await homes(ann.auth, '?limit=2&page=1'),
      await homes(ann.auth, '?limit=2&page=2'),
    ];
    expect(first.meta.total).toBe(4);
    const ids = [...first.data, ...second.data].map(({ id }) => id);
    expect(new Set(ids).size).toBe(4);
    expect(ids).not.toContain(gone.id);

    await prisma.user.update({ where: { id: ben.id }, data: { deletedAt: new Date() } });
    expect(await members(ann.auth)).toEqual([{ name: 'Ann', isMe: true }]);
    expect((await homes(ann.auth)).meta.total).toBe(3);
  });
});
