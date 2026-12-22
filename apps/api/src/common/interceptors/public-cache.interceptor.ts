import { createHash } from 'node:crypto';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
  UseInterceptors,
  applyDecorators,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Observable, map } from 'rxjs';

const CACHE_CONTROL = 'public, s-maxage=60, stale-while-revalidate=300';
const CACHE_KEY = 'publicCache';

/**
 * Dữ liệu công khai (listing, khu vực): CDN giữ 60 giây và dùng bản cũ thêm 300 giây trong lúc làm
 * mới. Thêm ETag để client và CDN hỏi lại bằng `If-None-Match` và nhận 304.
 */
@Injectable()
export class PublicCacheInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();
    // Có thông tin riêng của người dùng thì không cho CDN giữ.
    if (request.headers.authorization) {
      void reply.header('Cache-Control', 'private, no-store');
      return next.handle();
    }
    return next.handle().pipe(
      map((body) => {
        const etag = `W/"${createHash('sha1').update(JSON.stringify(body)).digest('base64url')}"`;
        void reply.header('Cache-Control', CACHE_CONTROL).header('ETag', etag);
        if (request.headers['if-none-match'] === etag) {
          void reply.status(304);
          return undefined;
        }
        return body;
      }),
    );
  }
}

export const PublicCache = () =>
  applyDecorators(SetMetadata(CACHE_KEY, true), UseInterceptors(PublicCacheInterceptor));
