import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  OVERVIEW_ROWS,
  OVERVIEW_WEEKS,
  type ActivityChange,
  type SiteOverview,
  type UpdateUserAccessInput,
  type UserDetail,
  type UserSearch,
} from '@homes/shared';
import { ok, pageOf } from '../../common/base/pagination';
import { lastWeeks } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { UsersRepository } from './users.repository';

const LOGINS = { credential: 'password', google: 'google', apple: 'apple' } as const;

const notFound = (message = 'User not found') =>
  new AppError(ERROR_CODES.NOT_FOUND, message, HttpStatus.NOT_FOUND);

/** ADMIN quản lý tài khoản của người khác. Tài khoản ADMIN chỉ đổi được trong database. */
@Injectable()
export class UserAdminService {
  constructor(
    private readonly users: UsersRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
  ) {}

  async search(query: UserSearch, admin: CurrentUserData, ip: string) {
    const { skip, meta } = pageOf(query, await this.users.count(query));
    const rows = await this.users.search(query, skip, query.limit);
    // Không ghi từ khoá: thường là email.
    await this.audit.record({
      actorId: admin.id,
      action: 'user.list',
      entity: 'user',
      ip,
      meta: { count: rows.length },
    });
    return {
      meta,
      data: rows.map(({ displayName, lockedAt, brokerage, ...user }) => ({
        ...user,
        name: displayName,
        brokerageName: brokerage?.name ?? null,
        isLocked: lockedAt !== null,
      })),
    };
  }

  /** Số đếm và tên nhân viên, không có email hay dữ liệu của khách, nên không ghi nhật ký. */
  async overview(): Promise<{ data: SiteOverview }> {
    const starts = lastWeeks(OVERVIEW_WEEKS);
    const noMfa = { text: '', needsMfa: true };
    const [homesForSale, lockedCount, staffCount, noMfaCount, people, created, sizes] =
      await Promise.all([
        this.users.countHomesForSale(),
        this.users.count({ text: '', isLocked: true }),
        this.users.countStaff(),
        this.users.count(noMfa),
        this.users.search(noMfa, 0, OVERVIEW_ROWS),
        this.users.createdByWeek(new Date(starts[0]!)),
        this.brokerages.sizes({ text: '', page: 1, limit: OVERVIEW_ROWS }),
      ]);
    const countOf = (start: string, isStaff: boolean) =>
      created.find((row) => row.week === start && row.isStaff === isStaff)?.count ?? 0;
    return ok({
      homesForSale,
      lockedCount,
      staffCount,
      staffWithoutMfa: {
        count: noMfaCount,
        people: people.map(({ id, displayName, brokerage }) => ({
          id,
          name: displayName,
          brokerageName: brokerage?.name ?? null,
        })),
      },
      weeks: starts.map((start) => ({
        start,
        buyers: countOf(start, false),
        staff: countOf(start, true),
      })),
      brokerages: { count: sizes.meta.total, top: sizes.data },
    });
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
