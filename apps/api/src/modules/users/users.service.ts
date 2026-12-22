import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  oauthProviderSchema,
  savedSearchFiltersSchema,
  type AccountExport,
} from '@homes/shared';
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
    const [row, messages] = await Promise.all([
      this.users.findPersonalData(id),
      this.users.findSentMessages(id),
    ]);
    if (!row) throw notFound();
    await this.audit.record({
      actorId: id,
      brokerageId,
      action: 'user.export',
      entity: 'user',
      entityId: id,
      ip,
    });
    const {
      agentProfile,
      accounts,
      passkeys,
      sessions,
      savedHomes,
      savedSearches,
      priceAlert,
      ...account
    } = row;
    const data: AccountExport = {
      exportedAt: new Date().toISOString(),
      account: { ...account, createdAt: account.createdAt.toISOString() },
      agentProfile,
      linkedLogins: accounts.map(({ providerId, createdAt }) => ({
        provider: oauthProviderSchema.parse(providerId),
        linkedAt: createdAt.toISOString(),
      })),
      passkeys: passkeys.map(({ name, createdAt }) => ({
        name,
        createdAt: createdAt?.toISOString() ?? null,
      })),
      sessions: sessions.map(({ ipAddress, userAgent, expiresAt }) => ({
        ip: ipAddress,
        userAgent,
        expiresAt: expiresAt.toISOString(),
      })),
      savedHomes: savedHomes.map(({ listing, listingId, note, createdAt }) => ({
        listingId,
        ...listing,
        note,
        savedAt: createdAt.toISOString(),
      })),
      sentMessages: messages.map(({ listing, message, tourDate, tourPart, createdAt }) => ({
        ...listing,
        message,
        tourDate: tourDate?.toISOString().slice(0, 10) ?? null,
        tourPart,
        sentAt: createdAt.toISOString(),
      })),
      priceEmailLocale: priceAlert?.locale ?? null,
      savedSearches: savedSearches.map(({ filters, createdAt, lastViewedAt, emailLocale }) => ({
        filters: savedSearchFiltersSchema.parse(filters),
        createdAt: createdAt.toISOString(),
        lastViewedAt: lastViewedAt.toISOString(),
        emailLocale,
      })),
    };
    return ok(data);
  }
}
