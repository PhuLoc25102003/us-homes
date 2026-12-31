import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { parseCorsOrigins, type Env } from '../../config/env';
import { applyCookies, SessionService } from '../auth/session.service';
import { TokenUserRepository } from '../auth/token-user.repository';
import { ANY_ORIGIN_KEY, IS_PUBLIC_KEY, OPTIONAL_AUTH_KEY } from '../decorators/public.decorator';
import '../decorators/current-user.decorator';
import { forbiddenError, unauthorizedError } from '../errors/app-error';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Guard toàn cục: mọi route cần phiên hợp lệ, trừ route có @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly trustedOrigins: Set<string>;

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly users: TokenUserRepository,
    config: ConfigService<Env, true>,
  ) {
    this.trustedOrigins = new Set(parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true })));
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets);
    const http = context.switchToHttp();
    if (!this.reflector.getAllAndOverride<boolean>(ANY_ORIGIN_KEY, targets)) {
      this.assertNotForeignOrigin(http.getRequest());
    }
    if (isPublic && !this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH_KEY, targets)) {
      return true;
    }

    const isSignedIn = await this.authenticate(http.getRequest(), http.getResponse());
    if (!isSignedIn && !isPublic) throw unauthorizedError();
    return true;
  }

  private async authenticate(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
    if (!request.headers.cookie) return false;
    const session = await this.sessions.find(request);
    // Đọc database để tài khoản đã xoá, bị khoá hoặc đã đổi quyền có hiệu lực ngay.
    const user = session?.userId && (await this.users.findActiveById(session.userId));
    if (!user) return false;
    this.assertTrustedOrigin(request);
    applyCookies(reply, session.cookies);
    request.user = {
      id: user.id,
      role: user.role,
      brokerageId: user.brokerageId,
      mfaEnabled: user.mfaEnabled,
    };
    return true;
  }

  /**
   * Chống trang khác đăng nhập hộ khách vào tài khoản của họ, nên áp dụng cả khi chưa có phiên.
   * Trình duyệt luôn gửi `Origin` khi đổi dữ liệu; máy chủ gọi API thì không có.
   */
  private assertNotForeignOrigin({ method, headers }: FastifyRequest): void {
    const { origin } = headers;
    if (!SAFE_METHODS.has(method) && origin !== undefined && !this.trustedOrigins.has(origin)) {
      throw forbiddenError();
    }
  }

  /** Chống CSRF: request đổi dữ liệu cần `Origin` thuộc danh sách tin cậy. */
  private assertTrustedOrigin({ method, headers }: FastifyRequest): void {
    if (!SAFE_METHODS.has(method) && !this.trustedOrigins.has(headers.origin ?? '')) {
      throw forbiddenError();
    }
  }
}
