import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type ActivityChange,
  type UpdateUserAccessInput,
  type UserDetail,
  type UserSearch,
} from '@homes/shared';
import { nameCursor, readNameCursor } from '../../common/base/name-cursor';
import { cursorPage, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { UsersRepository } from './users.repository';

const LOGINS = { credential: 'password', google: 'google', apple: 'apple' } as const;

const notFound = (message = 'User not found') =>
  new AppError(ERROR_CODES.NOT_FOUND, message, HttpStatus.NOT_FOUND);

/** ADMIN quản lý tài khoản của người khác. Tài khoản ADMIN chỉ đổi được trong database. */
@Injectable()
export class UserAdminService {
  constructor(
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
  ) {}

  async search({ cursor, limit, ...filters }: UserSearch, admin: CurrentUserData, ip: string) {
    const rows = await this.users.search(filters, readNameCursor(cursor), limit + 1);
    const page = cursorPage(rows, limit, nameCursor);
    // Không ghi từ khoá: thường là email.
    await this.audit.record({
      actorId: admin.id,
      action: 'user.list',
      entity: 'user',
      ip,
      meta: { count: page.data.length },
    });
    return {
      ...page,
      data: page.data.map(({ displayName, lockedAt, brokerage, ...user }) => ({
        ...user,
        name: displayName,
        brokerageName: brokerage?.name ?? null,
        isLocked: lockedAt !== null,
      })),
    };
  }

  async detail(id: string, admin: CurrentUserData, ip: string): Promise<{ data: UserDetail }> {
    const row = await this.users.findDetail(id);
    if (!row) throw notFound();
    const { displayName, lockedAt, brokerage, createdAt, accounts, coworkers, _count, ...user } =
      row;
    await this.audit.record({
      actorId: admin.id,
      brokerageId: brokerage?.id,
      action: 'user.view',
      entity: 'user',
      entityId: id,
      ip,
    });
    return ok({
      ...user,
      name: displayName,
      brokerageId: brokerage?.id ?? null,
      brokerageName: brokerage?.name ?? null,
      isLocked: lockedAt !== null,
      createdAt: createdAt.toISOString(),
      logins: accounts.flatMap(({ providerId }) =>
        providerId in LOGINS ? [LOGINS[providerId as keyof typeof LOGINS]] : [],
      ),
      homeCount: _count.listings,
      clientCount: _count.assignedLeads,
      coworkers: coworkers.map((person) => ({ id: person.id, name: person.displayName })),
      canEdit: user.role !== 'ADMIN',
    });
  }

  async updateAccess(id: string, input: UpdateUserAccessInput, admin: CurrentUserData, ip: string) {
    const result = await this.users.updateAccess(id, input);
    if (result.status === 'not-found') throw notFound();
    if (result.status === 'is-admin') throw forbiddenError();
    if (result.status === 'no-brokerage') throw notFound('Brokerage not found');
    if (result.status === 'no-heir') throw notFound('Choose someone else at the old brokerage');
    if (result.status === 'unverified') {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'This person has not confirmed their email yet',
        HttpStatus.CONFLICT,
      );
    }
    const { before, after, moved, brokerageId } = result;
    const changes: ActivityChange[] = [
      { field: 'role', from: before.role ?? null, to: after.role ?? null },
      { field: 'brokerage', from: before.brokerageName, to: after.brokerageName },
    ].filter(({ from, to }) => from !== to);
    if (changes.length === 0) return;
    await this.audit.record({
      actorId: admin.id,
      brokerageId,
      action: 'user.update',
      entity: 'user',
      entityId: id,
      ip,
      meta: { changes, transferToId: input.transferToId, ...moved },
    });
    await this.webCache.refresh(['agents', 'listings']);
  }

  async setLocked(id: string, isLocked: boolean, admin: CurrentUserData, ip: string) {
    const result = await this.users.setLocked(id, isLocked);
    if (!result) throw notFound();
    if (result.isAdmin) throw forbiddenError();
    if (!result.hasChanged) return;
    await this.audit.record({
      actorId: admin.id,
      brokerageId: result.brokerageId,
      action: isLocked ? 'user.lock' : 'user.unlock',
      entity: 'user',
      entityId: id,
      ip,
    });
    // Người bị khoá không còn ở trang agent và thẻ agent của trang nhà.
    await this.webCache.refresh(['agents', 'listings']);
  }
}
