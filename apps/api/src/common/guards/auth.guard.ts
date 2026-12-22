import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { FastifyRequest } from 'fastify';
import { AccessTokenService, unauthorizedError } from '../auth/access-token.service';
import { parseCorsOrigins, type Env } from '../../config/env';
import { forbiddenError } from '../errors/app-error';
import { TokenUserRepository } from '../auth/token-user.repository';
import { IS_PUBLIC_KEY, OPTIONAL_AUTH_KEY } from '../decorators/public.decorator';
import '../decorators/current-user.decorator';

function bearerToken({ headers }: FastifyRequest): string | null {
  const [scheme, token, ...rest] = (headers.authorization ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token && rest.length === 0 ? token : null;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** Cookie phiên của web (`ACCESS_COOKIE_NAME` trong `modules/auth/refresh-cookie.ts`). */
const ACCESS_COOKIE = 'access_token';

/** Guard toàn cục: mọi route cần access token hợp lệ, trừ route có @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly trustedOrigins: Set<string>;

  constructor(
    private readonly reflector: Reflector,
    private readonly accessTokens: AccessTokenService,
    private readonly users: TokenUserRepository,
    config: ConfigService<Env, true>,
  ) {
    this.trustedOrigins = new Set(parseCorsOrigins(config.get('CORS_ORIGINS', { infer: true })));
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const token = bearerToken(request) ?? this.cookieToken(request);

    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      // Token sai vẫn trả 401, để client refresh thay vì xem trang như khách.
      if (token && this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH_KEY, targets)) {
        await this.authenticate(request, token);
      }
      return true;
    }

    if (!token) {
      throw unauthorizedError();
    }
    await this.authenticate(request, token);
    return true;
  }

  /**
   * Phiên bằng cookie phải chống CSRF: request đổi dữ liệu cần `Origin` thuộc danh sách tin cậy.
   * Bearer không cần vì trình duyệt không tự gắn header này.
   */
  private cookieToken(request: FastifyRequest): string | null {
    const token = (request.cookies as Record<string, string | undefined> | undefined)?.[
      ACCESS_COOKIE
    ];
    if (!token) return null;
    if (
      !SAFE_METHODS.has(request.method) &&
      !this.trustedOrigins.has(request.headers.origin ?? '')
    ) {
      throw forbiddenError();
    }
    return token;
  }

  private async authenticate(request: FastifyRequest, token: string): Promise<void> {
    const claims = await this.accessTokens.verify(token);
    // Đọc database để tài khoản đã xoá, đã đổi quyền hoặc đã đăng xuất mọi nơi có hiệu lực ngay.
    const user = await this.users.findActiveById(claims.sub);
    if (!user || user.tokenVersion !== claims.tv) {
      throw unauthorizedError();
    }
    request.user = { id: user.id, role: user.role, brokerageId: user.brokerageId };
  }
}
