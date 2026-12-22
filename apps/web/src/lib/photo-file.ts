import { ERROR_CODES, MAX_PHOTO_BYTES, PHOTO_TYPES } from '@homes/shared';
import { HttpError } from './api/http-error';

/** Từ chối ngay ở trình duyệt, để không phải chờ tải lên một file chắc chắn bị trả về. */
export function assertPhotoFile(file: File): void {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) {
    throw new HttpError('Wrong type', 415, ERROR_CODES.UNSUPPORTED_MEDIA_TYPE);
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new HttpError('Too large', 413, ERROR_CODES.PAYLOAD_TOO_LARGE);
  }
}

const REASONS: Partial<Record<string, 'type' | 'size' | 'limit'>> = {
  [ERROR_CODES.UNSUPPORTED_MEDIA_TYPE]: 'type',
  [ERROR_CODES.PAYLOAD_TOO_LARGE]: 'size',
  [ERROR_CODES.PHOTO_LIMIT]: 'limit',
};

/** Khoá i18n nói vì sao ảnh không tải lên được. */
export const photoErrorKey = (error: unknown) =>
  `photoFile.${(error instanceof HttpError && REASONS[error.code]) || 'failed'}` as const;
