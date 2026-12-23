import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Role } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { unauthorizedError } from '../errors/app-error';

export interface CurrentUserData {
  id: string;
  role: Role;
  /** Công ty môi giới của người dùng, dùng để lọc dữ liệu theo công ty. */
  brokerageId: string | null;
  /** Đã bật xác thực hai lớp. */
  mfaEnabled: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    /** `AuthGuard` gán sau khi xác thực access token. */
    user?: CurrentUserData;
  }
}

/**
 * Người dùng nếu có, dùng cùng `@OptionalAuth()`. Khách nhận `null`.
 * @public Chưa route nào dùng.
 */
export const OptionalUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentUserData | null =>
    context.switchToHttp().getRequest<FastifyRequest>().user ?? null,
);

/** Người dùng đã đăng nhập. Chỉ dùng trên route không có `@Public()`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentUserData => {
    const { user } = context.switchToHttp().getRequest<FastifyRequest>();
    if (!user) {
      throw unauthorizedError();
    }
    return user;
  },
);
