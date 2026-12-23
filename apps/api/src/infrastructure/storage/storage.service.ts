import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { ERROR_CODES } from '@homes/shared';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { encodePhoto } from './encode-photo';
import { newPhotoKey, type PhotoStore } from './photo-store';
import { StorageRepository } from './storage.repository';

export const PHOTO_STORE = Symbol('PHOTO_STORE');

const UNUSED_AFTER_MS = 24 * 60 * 60_000;

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    @Inject(PHOTO_STORE) private readonly store: PhotoStore | null,
    private readonly files: StorageRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  get isAvailable(): boolean {
    return this.store !== null;
  }

  /**
   * Mã hoá lại rồi lưu. Không có hàm xoá: bản ghi trong database mất thì `removeUnused` dọn file,
   * nên trang đang mở của khách không bị vỡ ảnh ngay.
   */
  async savePhoto(file: Buffer, maxEdge: number) {
    if (!this.store) {
      throw new AppError(
        ERROR_CODES.UPLOAD_UNAVAILABLE,
        'Photo upload is not set up on this server',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const photo = await encodePhoto(file, maxEdge);
    if (!photo) {
      throw new AppError(
        ERROR_CODES.UNSUPPORTED_MEDIA_TYPE,
        'Send a JPEG, PNG or WebP photo',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }
    const key = newPhotoKey();
    await this.store.put(key, photo.body);
    return { key, url: this.store.publicUrl(key), width: photo.width, height: photo.height };
  }

  @Cron('30 9 * * *', { timeZone: 'UTC', waitForCompletion: true })
  async cleanUp(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    try {
      const removed = await this.removeUnused(new Date());
      if (removed > 0) this.logger.log(`Đã dọn ${removed} ảnh không còn dùng`);
    } catch (error) {
      this.logger.error('Không dọn được ảnh', error);
    }
  }

  /** Xoá file đã quá 24 giờ mà không bản ghi nào trỏ tới. Trả về số file đã xoá. */
  async removeUnused(now: Date): Promise<number> {
    if (!this.store) return 0;
    const before = now.getTime() - UNUSED_AFTER_MS;
    let removed = 0;
    for await (const files of this.store.list()) {
      const old = files.filter(({ savedAt }) => savedAt.getTime() < before).map(({ key }) => key);
      if (old.length === 0) continue;
      const inUse = await this.files.keysInUse(old);
      const unused = old.filter((key) => !inUse.has(key));
      if (unused.length > 0) await this.store.remove(unused);
      removed += unused.length;
    }
    return removed;
  }
}
