import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { validateEnv } from '../src/config/env';
import { createPhotoStore, s3Store } from '../src/infrastructure/storage/photo-store';

const BASE = { DATABASE_URL: 'postgresql://x', AUTH_SECRET: 'x'.repeat(32) };
const PRODUCTION = {
  ...BASE,
  NODE_ENV: 'production',
  SMTP_URL: 'smtp://mail:25',
  MAIL_FROM: 'Homes <a@b.co>',
};
const S3 = {
  STORAGE_ENDPOINT: 'https://s3.test',
  STORAGE_BUCKET: 'homes',
  STORAGE_ACCESS_KEY_ID: 'id',
  STORAGE_SECRET_ACCESS_KEY: 'secret',
  STORAGE_PUBLIC_URL: 'https://photos.test/',
};
const store = (env: Record<string, string>) => createPhotoStore(validateEnv(env));

describe('createPhotoStore', () => {
  it('production thiếu cấu hình thì tắt, kể cả khi chỉ thiếu một biến', () => {
    expect(store(PRODUCTION)).toBeNull();
    for (const name of Object.keys(S3)) {
      expect(store({ ...PRODUCTION, ...S3, [name]: '' })).toBeNull();
    }
  });

  it('đủ khoá thì dùng tên miền của kho, máy local thì API tự phục vụ', () => {
    expect(store({ ...PRODUCTION, ...S3 })?.publicUrl('photos/a.jpg')).toBe(
      'https://photos.test/photos/a.jpg',
    );
    expect(store(BASE)?.publicUrl('photos/a.jpg')).toBe(
      'http://localhost:4000/uploads/photos/a.jpg',
    );
  });
});

describe('s3Store', () => {
  let close = () => {};
  afterEach(() => close());

  it('nói đúng giao thức S3: lưu, liệt kê nhiều trang, xoá', async () => {
    const calls: { method?: string; url?: string; type?: string; body: string }[] = [];
    const page = (key: string, next: string) =>
      `<ListBucketResult><Contents><Key>${key}</Key><LastModified>2026-01-02T00:00:00.000Z</LastModified></Contents>${next}</ListBucketResult>`;
    const reply = ({ method, url = '' }: IncomingMessage) => {
      if (method === 'PUT') return '';
      if (method === 'POST') return '<DeleteResult/>';
      return url.includes('continuation-token')
        ? page('photos/b.jpg', '')
        : page('photos/a.jpg', '<NextContinuationToken>n</NextContinuationToken>');
    };
    const server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const { method, url, headers } = request;
        const body = Buffer.concat(chunks).toString();
        calls.push({ method, url, type: headers['content-type'], body });
        response.setHeader('content-type', 'application/xml').end(reply(request));
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    close = () => void server.close();
    const { port } = server.address() as AddressInfo;
    const env = validateEnv({ ...BASE, ...S3, STORAGE_ENDPOINT: `http://127.0.0.1:${port}` });
    const s3 = s3Store(env);

    await s3.put('photos/a.jpg', Buffer.from('jpeg'));
    expect(calls[0]).toMatchObject({ method: 'PUT', type: 'image/jpeg', body: 'jpeg' });
    expect(calls[0]?.url).toMatch(/^\/homes\/photos\/a\.jpg/);

    const keys: string[] = [];
    for await (const files of s3.list()) keys.push(...files.map(({ key }) => key));
    expect(keys).toEqual(['photos/a.jpg', 'photos/b.jpg']);

    await s3.remove(keys);
    expect(calls.at(-1)?.body).toContain('<Key>photos/b.jpg</Key>');
  });
});
