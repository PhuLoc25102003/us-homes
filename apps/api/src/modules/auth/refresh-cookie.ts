import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieSerializeOptions } from '@fastify/cookie';
import { ERROR_CODES } from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../common/errors/app-error';
import { durationToSeconds, parseCorsOrigins, type Env } from '../../config/env';
import type { SessionClient } from './auth-session.service';

export const REFRESH_COOKIE_NAME = 'refresh_token';
/**
 * Access token ngắn hạn trong cookie `httpOnly` để Server Component của web đọc được phiên
 * (gọi API kèm cookie, render sẵn trang có đăng nhập). Client vẫn dùng token trong bộ nhớ.
 */
export const ACCESS_COOKIE_NAME = 'access_token';

/** Trình duyệt chỉ gửi cookie này tới các route auth. */
const REFRESH_COOKIE_PATH = '/api/v1/auth';

export function sessionClientOf(request: FastifyRequest): SessionClient {
  return { userAgent: request.headers['user-agent'], ip: request.ip };
}

@Injectable()
export class RefreshCookie {
  private readonly options: CookieSerializeOptions;
  private readonly accessTtlSeconds: number;
  private readonly trustedOrigins: Set<string>;

  constructor(config: ConfigService<Env, true>) {
    const sameSite = config.get('REFRESH_COOKIE_SAME_SITE', { infer: true });
    const domain = config.get('REFRESH_COOKIE_DOMAIN', { infer: true });
    this.options = {
      httpOnly: true,
      // Trình duyệt từ chối cookie SameSite=None nếu thiếu Secure.
      secure: config.get('NODE_ENV', { infer: true }) === 'production' || sameSite === 'none',
      sameSite,
      path: REFRESH_COOKIE_PATH,
      ...(domain ? { domain } : {}),
    };
    this.accessTtlSeconds = durationToSeconds(config.get('JWT_ACCESS_TTL', { infer: true }));
    this.trustedOrigins = new Set(parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true })));
  }

  read(request: FastifyRequest): string | undefined {
    return request.cookies[REFRESH_COOKIE_NAME];
  }

  set(reply: FastifyReply, token: string, expires: Date): void {
    void reply.setCookie(REFRESH_COOKIE_NAME, token, { ...this.options, expires });
  }

  /** Cùng domain, `SameSite` và `Secure` với cookie refresh, nhưng gửi tới mọi đường dẫn. */
  setAccess(reply: FastifyReply, token: string): void {
    void reply.setCookie(ACCESS_COOKIE_NAME, token, {
      ...this.options,
      path: '/',
      maxAge: this.accessTtlSeconds,
    });
  }

  clear(reply: FastifyReply): void {
    void reply.clearCookie(REFRESH_COOKIE_NAME, this.options);
    void reply.clearCookie(ACCESS_COOKIE_NAME, { ...this.options, path: '/' });
  }

  isTrustedOrigin(origin: string | undefined): boolean {
    return origin !== undefined && this.trustedOrigins.has(origin);
  }

  /** Chống CSRF: trình duyệt luôn gửi `Origin` với POST khác nguồn. */
  assertTrustedOrigin({ headers: { origin } }: FastifyRequest): void {
    if (origin !== undefined && !this.trustedOrigins.has(origin)) {
      throw new AppError(
        ERROR_CODES.FORBIDDEN,
        'Request origin is not allowed',
        HttpStatus.FORBIDDEN,
      );
    }
  }
}
