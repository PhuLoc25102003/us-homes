import { randomUUID } from 'node:crypto';
import { mkdir, readdir, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { localPhotoDir, type Env } from '../../config/env';

/** Mọi ảnh nằm dưới tiền tố này, việc dọn file không đụng tới thứ khác trong kho. */
const PREFIX = 'photos/';
/** Địa chỉ mà API phục vụ ảnh khi không có kho S3. */
export const LOCAL_PHOTO_PATH = '/uploads/';

export interface StoredFile {
  key: string;
  savedAt: Date;
}

export interface PhotoStore {
  put(key: string, body: Buffer): Promise<void>;
  /** Từng lô, tối đa 1.000 file. */
  list(): AsyncIterable<StoredFile[]>;
  remove(keys: string[]): Promise<void>;
  publicUrl(key: string): string;
}

/** Tên ngẫu nhiên, không lộ địa chỉ nhà hay tên người. */
export const newPhotoKey = () => `${PREFIX}${randomUUID()}.jpg`;

type S3Env = Pick<
  Env,
  | 'STORAGE_ENDPOINT'
  | 'STORAGE_REGION'
  | 'STORAGE_BUCKET'
  | 'STORAGE_ACCESS_KEY_ID'
  | 'STORAGE_SECRET_ACCESS_KEY'
  | 'STORAGE_PUBLIC_URL'
>;

export function s3Store(env: S3Env): PhotoStore {
  const Bucket = env.STORAGE_BUCKET;
  const client = new S3Client({
    endpoint: env.STORAGE_ENDPOINT,
    region: env.STORAGE_REGION,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY,
    },
    // Không phải kho S3-compatible nào cũng hiểu checksum mới của AWS.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });
  return {
    async put(Key, Body) {
      await client.send(
        new PutObjectCommand({
          Bucket,
          Key,
          Body,
          ContentType: 'image/jpeg',
          // Mỗi ảnh một tên, nội dung không bao giờ đổi.
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
    },
    async *list() {
      let ContinuationToken: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({ Bucket, Prefix: PREFIX, ContinuationToken }),
        );
        yield (page.Contents ?? []).flatMap(({ Key, LastModified }) =>
          Key && LastModified ? [{ key: Key, savedAt: LastModified }] : [],
        );
        ContinuationToken = page.NextContinuationToken;
      } while (ContinuationToken);
    },
    async remove(keys) {
      const Objects = keys.map((Key) => ({ Key }));
      const { Errors } = await client.send(
        new DeleteObjectsCommand({ Bucket, Delete: { Objects, Quiet: true } }),
      );
      if (Errors?.length)
        throw new Error(`Không xoá được ${Errors.length} ảnh: ${Errors[0]?.Code}`);
    },
    publicUrl: (key) => `${env.STORAGE_PUBLIC_URL}/${key}`,
  };
}

export function localStore(dir: string, apiUrl: string): PhotoStore {
  const folder = join(dir, PREFIX);
  return {
    async put(key, body) {
      await mkdir(folder, { recursive: true });
      await writeFile(join(dir, key), body);
    },
    async *list() {
      const names = await readdir(folder).catch(() => []);
      yield await Promise.all(
        names.map(async (name) => ({
          key: `${PREFIX}${name}`,
          savedAt: (await stat(join(folder, name))).mtime,
        })),
      );
    },
    async remove(keys) {
      await Promise.all(keys.map((key) => unlink(join(dir, key))));
    },
    publicUrl: (key) => `${apiUrl}${LOCAL_PHOTO_PATH}${key}`,
  };
}

/** `null` khi chưa cấu hình: web ẩn nút tải ảnh, API trả `UPLOAD_UNAVAILABLE`. */
export function createPhotoStore(env: Env): PhotoStore | null {
  const dir = localPhotoDir(env);
  if (dir) return localStore(dir, new URL(env.API_PUBLIC_URL).origin);
  const isComplete =
    env.STORAGE_ENDPOINT &&
    env.STORAGE_BUCKET &&
    env.STORAGE_ACCESS_KEY_ID &&
    env.STORAGE_SECRET_ACCESS_KEY &&
    env.STORAGE_PUBLIC_URL;
  return isComplete ? s3Store(env) : null;
}
