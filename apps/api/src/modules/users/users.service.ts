import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, savedSearchFiltersSchema, type AccountExport } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { toAuthUser, UsersRepository } from './users.repository';

const notFound = () => new AppError(ERROR_CODES.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND);

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
  ) {}

  async getMe(id: string) {
    const account = await this.users.findAccount(id);
    if (!account) throw notFound();
    return ok({ user: toAuthUser(account) });
  }

  /** Có email, IP và thiết bị nên mỗi lần tải ghi nhật ký. */
  async exportMe({ id, brokerageId }: CurrentUserData, ip: string) {
    const row = await this.users.findPersonalData(id);
    if (!row) throw notFound();
    await this.audit.record({
      actorId: id,
      brokerageId,
      action: 'user.export',
      entity: 'user',
      entityId: id,
      ip,
    });
    const { agentProfile, oauthAccounts, refreshSessions, savedHomes, savedSearches, ...account } =
      row;
    const data: AccountExport = {
      exportedAt: new Date().toISOString(),
      account: { ...account, createdAt: account.createdAt.toISOString() },
      agentProfile,
      linkedLogins: oauthAccounts.map(({ provider, createdAt }) => ({
        provider,
        linkedAt: createdAt.toISOString(),
      })),
      sessions: refreshSessions.map(({ expiresAt, revokedAt, ...session }) => ({
        ...session,
        expiresAt: expiresAt.toISOString(),
        revokedAt: revokedAt?.toISOString() ?? null,
      })),
      savedHomes: savedHomes.map(({ listing, listingId, createdAt }) => ({
        listingId,
        ...listing,
        savedAt: createdAt.toISOString(),
      })),
      savedSearches: savedSearches.map(({ filters, createdAt, lastViewedAt }) => ({
        filters: savedSearchFiltersSchema.parse(filters),
        createdAt: createdAt.toISOString(),
        lastViewedAt: lastViewedAt.toISOString(),
      })),
    };
    return ok(data);
  }
}
