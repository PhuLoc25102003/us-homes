import { mkdtemp, rm, stat, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { MAX_LISTING_PHOTOS, MAX_PHOTO_BYTES } from '@homes/shared';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { localStore } from '../src/infrastructure/storage/photo-store';
import { StorageService } from '../src/infrastructure/storage/storage.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

const DAY_MS = 24 * 60 * 60_000;
const webCache = { refresh: vi.fn() };
let dir: string;
let app: NestFastifyApplication;
let prisma: PrismaService;
let jpeg: Buffer;
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'homes-photos-'));
  app = await createTestApp({}, {}, { webCache, photoStore: localStore(dir, 'http://api.test') });
  prisma = app.get(PrismaService);
  // Ảnh dọc chụp bằng điện thoại: điểm ảnh nằm ngang, hướng 6, kèm toạ độ GPS.
  jpeg = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: 'teal' } })
    .withExif({
      IFD0: { Make: 'Phone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '37/1 18/1 0/1' },
    })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();
});
beforeEach(async () => {
  await resetDatabase(prisma);
  webCache.refresh.mockClear();
});
afterAll(async () => {
  await app.close();
  await rm(dir, { recursive: true });
});

type Agent = Awaited<ReturnType<typeof createUser>>;
interface Photo {
  id: string;
  url: string;
}
const createAgentHome = async () => {
  const agent = await createUser(app, { role: 'AGENT' });
  const { id } = await createListing(app, { agentId: agent.id });
  return { agent, id, url: `/api/v1/listings/${id}/photos` };
};
const upload = (url: string, agent: Agent, file = jpeg) =>
  http().post(url).set(agent.auth).attach('file', file, 'photo.jpg');
const add = async (url: string, agent: Agent) =>
  ((await upload(url, agent).expect(201)).body as { data: Photo }).data;
const list = async (url: string, agent: Agent) =>
  ((await http().get(url).set(agent.auth).expect(200)).body as { data: { photos: Photo[] } }).data
    .photos;
const pathOf = (url: string) => join(dir, new URL(url).pathname.replace('/uploads/', ''));

describe('ảnh nhà', () => {
  it('hỏi được máy chủ có nhận ảnh không trước khi có nhà', async () => {
    const agent = await createUser(app, { role: 'AGENT' });
    const buyer = await createUser(app);
    const ask = '/api/v1/listings/photo-upload';
    await http().get(ask).expect(401);
    await http().get(ask).set(buyer.auth).expect(403);
    const { body } = await http().get(ask).set(agent.auth).expect(200);
    expect(body.data).toEqual({ canUpload: true });
  });

  it('khách nhận 401, người mua và agent khác nhận 403 ở mọi thao tác', async () => {
    const { agent, url } = await createAgentHome();
    const { id } = await add(url, agent);
    const body = { photos: [{ id, alt: 'Mine now', light: null }] };
    const attempt = (auth: Partial<Agent['auth']>, status: number) =>
      Promise.all([
        http().get(url).set(auth).expect(status),
        http().post(url).set(auth).attach('file', jpeg, 'a.jpg').expect(status),
        http().patch(url).set(auth).send(body).expect(status),
        http().delete(`${url}/${id}`).set(auth).expect(status),
      ]);
    await attempt({}, 401);
    await attempt((await createUser(app, { role: 'AGENT' })).auth, 403);
    await attempt((await createUser(app, { role: 'BUYER' })).auth, 403);
    expect(await list(url, agent)).toMatchObject([{ id, alt: '' }]);
  });

  it('mã hoá lại: xoay đúng chiều, thu nhỏ, bỏ EXIF và GPS, tên file ngẫu nhiên', async () => {
    const { agent, id, url } = await createAgentHome();
    const { body } = await upload(url, agent).expect(201);
    expect(body.data).toMatchObject({ width: 1707, height: 2560, alt: '', light: null });
    const photo = body.data as Photo;
    expect(photo.url).toMatch(/^http:\/\/api\.test\/uploads\/photos\/[\da-f-]{36}\.jpg$/);
    const saved = await sharp(pathOf(photo.url)).metadata();
    expect(saved).toMatchObject({ format: 'jpeg', width: 1707, height: 2560 });
    expect(saved.exif).toBeUndefined();
    expect(saved.orientation).toBeUndefined();
    expect(webCache.refresh).toHaveBeenCalledWith(['listings']);
    const detail = await http().get(`/api/v1/listings/${id}`).expect(200);
    expect(detail.body.data.coverPhotoUrl).toBe(photo.url);
  });

  it('nhận PNG và WebP', async () => {
    const { agent, url } = await createAgentHome();
    await upload(url, agent, await sharp(jpeg).png().toBuffer()).expect(201);
    await upload(url, agent, await sharp(jpeg).webp().toBuffer()).expect(201);
  });

  it('kiểm tra nội dung thật: file giả ảnh, SVG, GIF và TIFF trả 415', async () => {
    const { agent, url } = await createAgentHome();
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>';
    const small = sharp(jpeg).resize(20);
    for (const file of [
      Buffer.from('<script>alert(1)</script>'),
      Buffer.from(svg),
      await small.clone().gif().toBuffer(),
      await small.clone().tiff().toBuffer(),
    ]) {
      const { body } = await upload(url, agent, file).expect(415);
      expect(body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    }
    expect(await list(url, agent)).toEqual([]);
  });

  it('quá 15 MB trả 413, không có file trả 400', async () => {
    const { agent, url } = await createAgentHome();
    await upload(url, agent, Buffer.alloc(MAX_PHOTO_BYTES + 1)).expect(413);
    await http().post(url).set(agent.auth).send({ file: 'x' }).expect(400);
  });

  it('tải nhiều ảnh cùng lúc vẫn không vượt quá số ảnh tối đa', async () => {
    const { agent, id, url } = await createAgentHome();
    await prisma.listingPhoto.createMany({
      data: Array.from({ length: MAX_LISTING_PHOTOS - 1 }, (_, position) => ({
        listingId: id,
        url: `https://example.com/${position}.jpg`,
        position,
      })),
    });
    const results = await Promise.all([upload(url, agent), upload(url, agent), upload(url, agent)]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 422, 422]);
    expect(results.find(({ status }) => status === 422)?.body.error.code).toBe('PHOTO_LIMIT');
    expect(await list(url, agent)).toHaveLength(MAX_LISTING_PHOTOS);
  });

  it('đổi thứ tự, mô tả, ngày đêm; ảnh không gửi lên thì đứng sau', async () => {
    const { agent, id, url } = await createAgentHome();
    const [a, b, c] = [await add(url, agent), await add(url, agent), await add(url, agent)];
    const photos = [
      { id: c.id, alt: 'Kitchen', light: 'night' },
      { id: a.id, alt: '', light: 'day' },
    ];
    webCache.refresh.mockClear();
    await http().patch(url).set(agent.auth).send({ photos }).expect(204);
    expect(await list(url, agent)).toMatchObject([...photos, { id: b.id }]);
    expect(webCache.refresh).toHaveBeenCalledWith(['listings']);
    const detail = await http().get(`/api/v1/listings/${id}`).expect(200);
    expect(detail.body.data.coverPhotoUrl).toBe(c.url);
  });

  it('không sửa hay xoá được ảnh của nhà khác qua nhà của mình', async () => {
    const mine = await createAgentHome();
    const other = await createAgentHome();
    const { id } = await add(other.url, other.agent);
    const photos = [{ id, alt: 'Stolen', light: null }];
    await http().patch(mine.url).set(mine.agent.auth).send({ photos }).expect(409);
    await http().delete(`${mine.url}/${id}`).set(mine.agent.auth).expect(404);
    expect(await list(other.url, other.agent)).toMatchObject([{ id, alt: '' }]);
  });

  it('danh sách có id lặp lại trả 400', async () => {
    const { agent, url } = await createAgentHome();
    const { id } = await add(url, agent);
    const photo = { id, alt: '', light: null };
    await http()
      .patch(url)
      .set(agent.auth)
      .send({ photos: [photo, photo] })
      .expect(400);
  });

  it('xoá ảnh ghi AuditLog và làm mới trang công khai', async () => {
    const { agent, id, url } = await createAgentHome();
    const photo = await add(url, agent);
    webCache.refresh.mockClear();
    await http().delete(`${url}/${photo.id}`).set(agent.auth).expect(204);
    expect(await list(url, agent)).toEqual([]);
    expect(webCache.refresh).toHaveBeenCalledWith(['listings']);
    const log = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'listing.photo.delete' },
    });
    expect(log).toMatchObject({ actorId: agent.id, entityId: id, meta: { photoId: photo.id } });
  });
});

describe('ảnh hồ sơ agent', () => {
  const URL_ME = '/api/v1/agents/me/photo';

  it('khách nhận 401, người mua nhận 403', async () => {
    const buyer = await createUser(app, { role: 'BUYER' });
    await http().put(URL_ME).attach('file', jpeg, 'a.jpg').expect(401);
    await http().delete(URL_ME).expect(401);
    await http().put(URL_ME).set(buyer.auth).attach('file', jpeg, 'a.jpg').expect(403);
    await http().delete(URL_ME).set(buyer.auth).expect(403);
  });

  it('tải lên, thay và gỡ ảnh mà không đổi phần còn lại của hồ sơ', async () => {
    const agent = await createUser(app, { role: 'AGENT', licenseNumber: 'L-1' });
    await prisma.agentProfile.create({ data: { userId: agent.id, bio: 'Hi', isPublished: true } });
    const put = () => http().put(URL_ME).set(agent.auth).attach('file', jpeg, 'a.jpg').expect(200);
    const first = (await put()).body.data as { photoUrl: string };
    expect(first).toMatchObject({ bio: 'Hi', isPublished: true, canUploadPhoto: true });
    expect(await sharp(pathOf(first.photoUrl)).metadata()).toMatchObject({
      width: 800,
      height: 1200,
    });
    expect((await put()).body.data.photoUrl).not.toBe(first.photoUrl);
    const { body } = await http().delete(URL_ME).set(agent.auth).expect(200);
    expect(body.data).toMatchObject({ photoUrl: null, bio: 'Hi' });
    expect(webCache.refresh).toHaveBeenCalledWith(['agents', 'listings']);
  });
});

describe('dọn file', () => {
  it('chỉ xoá file quá 24 giờ mà không nhà hay agent nào dùng', async () => {
    const { agent, url } = await createAgentHome();
    const used = await add(url, agent);
    const removed = await add(url, agent);
    const { body } = await http()
      .put('/api/v1/agents/me/photo')
      .set(agent.auth)
      .attach('file', jpeg, 'a.jpg');
    const portrait = body.data.photoUrl as string;
    await http().delete(`${url}/${removed.id}`).set(agent.auth).expect(204);

    const storage = app.get(StorageService);
    await storage.removeUnused(new Date());
    await expect(stat(pathOf(removed.url))).resolves.toBeDefined();

    const old = new Date(Date.now() - 2 * DAY_MS);
    for (const file of [used.url, removed.url, portrait]) await utimes(pathOf(file), old, old);
    expect(await storage.removeUnused(new Date())).toBeGreaterThanOrEqual(1);
    await expect(stat(pathOf(removed.url))).rejects.toThrow();
    await expect(stat(pathOf(used.url))).resolves.toBeDefined();
    await expect(stat(pathOf(portrait))).resolves.toBeDefined();
  });
});

describe('máy chủ chưa có kho ảnh', () => {
  it('trả 503 với mã rõ ràng và báo cho web ẩn nút', async () => {
    const bare = await createTestApp();
    try {
      const { agent, url } = await createAgentHome();
      const server = () => request(bare.getHttpServer());
      const { body } = await server()
        .post(url)
        .set(agent.auth)
        .attach('file', jpeg, 'a.jpg')
        .expect(503);
      expect(body.error.code).toBe('UPLOAD_UNAVAILABLE');
      const photos = await server().get(url).set(agent.auth).expect(200);
      expect(photos.body.data).toEqual({ canUpload: false, photos: [] });
      const profile = await server().get('/api/v1/agents/me').set(agent.auth).expect(200);
      expect(profile.body.data.canUploadPhoto).toBe(false);
    } finally {
      await bare.close();
    }
  });
});
