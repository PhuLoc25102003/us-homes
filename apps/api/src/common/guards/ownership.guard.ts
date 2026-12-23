import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES, type ErrorCode } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { canManageListing, canManageStaff, type ResourceOwner } from '../auth/can-manage-listing';
import { OwnershipRepository, type OwnedResource } from '../auth/ownership.repository';
import { CHECK_OWNERSHIP_KEY, type OwnershipCheck } from '../decorators/check-ownership.decorator';
import { AppError, forbiddenError, unauthorizedError } from '../errors/app-error';
import type { CurrentUserData } from '../decorators/current-user.decorator';

interface ResourceRule {
  canAccess: (owner: ResourceOwner & { source?: string }, user: CurrentUserData) => boolean;
  notFoundCode: ErrorCode;
  notFoundMessage: string;
}

const listingRule: ResourceRule = {
  // Không rõ nguồn thì coi như không sửa được.
  canAccess: ({ source = '', ...owner }, user) => canManageListing({ ...owner, source }, user),
  notFoundCode: ERROR_CODES.LISTING_NOT_FOUND,
  notFoundMessage: 'Listing not found',
};

const RESOURCES: Record<OwnedResource, ResourceRule> = {
  listing: listingRule,
  // Người gỡ được thì khôi phục được.
  removedListing: listingRule,
  // Lead chứa thông tin cá nhân: chỉ agent được giao, ADMIN vào qua audit log.
  lead: {
    canAccess: (owner, user) => owner.agentId === user.id,
    notFoundCode: ERROR_CODES.LEAD_NOT_FOUND,
    notFoundMessage: 'Lead not found',
  },
  staff: {
    canAccess: canManageStaff,
    notFoundCode: ERROR_CODES.NOT_FOUND,
    notFoundMessage: 'Staff member not found',
  },
  staffInvite: {
    canAccess: canManageStaff,
    notFoundCode: ERROR_CODES.NOT_FOUND,
    notFoundMessage: 'Invite not found',
  },
};

/** Chạy sau `RolesGuard`. Chỉ áp dụng cho route có @CheckOwnership(). */
@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly ownership: OwnershipRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const check = this.reflector.getAllAndOverride<OwnershipCheck | undefined>(
      CHECK_OWNERSHIP_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!check) {
      return true;
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const { user } = request;
    if (!user) {
      throw unauthorizedError();
    }

    const config = RESOURCES[check.resource];
    const id = (request.params as Record<string, string | undefined>)[check.param];
    const owner = id ? await this.ownership.findOwner(check.resource, id) : null;
    if (!owner) {
      throw new AppError(config.notFoundCode, config.notFoundMessage, HttpStatus.NOT_FOUND);
    }
    if (!config.canAccess(owner, user)) {
      throw forbiddenError();
    }
    return true;
  }
}
