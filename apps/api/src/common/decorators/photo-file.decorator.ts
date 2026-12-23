import { createParamDecorator, HttpStatus, type ExecutionContext } from '@nestjs/common';
import { ERROR_CODES, MAX_PHOTO_BYTES } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import '@fastify/multipart';
import { AppError } from '../errors/app-error';

/**
 * Nội dung của file duy nhất trong form `multipart/form-data`. Lớn quá thì trả 413. Chưa kiểm tra
 * định dạng: `StorageService.savePhoto` đọc nội dung thật, không tin tên file hay `Content-Type`.
 */
export const PhotoFile = createParamDecorator(async (_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<FastifyRequest>();
  const file = request.isMultipart()
    ? await request.file({ limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 } })
    : undefined;
  if (!file) {
    throw new AppError(
      ERROR_CODES.BAD_REQUEST,
      'Send one photo as multipart/form-data',
      HttpStatus.BAD_REQUEST,
    );
  }
  return file.toBuffer();
});
