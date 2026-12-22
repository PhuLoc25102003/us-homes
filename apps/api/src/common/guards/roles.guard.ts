import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ERROR_CODES, type Role } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { needsMfa } from '../auth/needs-mfa';
import type { Env } from '../../config/env';
import { AppError, forbiddenError, unauthorizedError } from '../errors/app-error';
import '../decorators/current-user.decorator';

/**
 * Chạy sau `AuthGuard`. Route không có @Roles() không bị giới hạn theo vai trò.
 * Route có @Roles() là khu làm việc của nhân viên, nên đòi thêm xác thực hai lớp.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService<Env, true>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest<FastifyRequest>();
    if (!user) {
      throw unauthorizedError();
    }
    if (!roles.includes(user.role)) {
      throw forbiddenError();
    }
    if (!user.mfaEnabled && needsMfa(user.role, this.config)) {
      throw new AppError(
        ERROR_CODES.MFA_REQUIRED,
        'Turn on two-step login to use this',
        HttpStatus.FORBIDDEN,
      );
    }
    return true;
  }
}
