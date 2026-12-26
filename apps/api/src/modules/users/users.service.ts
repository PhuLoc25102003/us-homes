import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  oauthProviderSchema,
  savedSearchFiltersSchema,
  visitChecksSchema,
  type AccountExport,
  type CursorPagination,
  type SentMessage,
} from '@homes/shared';
import { newestPage, ok } from '../../common/base/pagination';
import { dayOf } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { toReply } from '../../common/base/replies';
import { toTour } from '../leads/leads.repository';
import { toAuthUser, UsersRepository } from './users.repository';

const notFound = () => new AppError(ERROR_CODES.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND);

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
  ) {}

  async getMe(id: string) {
    const account = await this.users.findAccount(id);
    if (!account) throw notFound();
    return ok({ user: toAuthUser(account) });
  }

  /** Tên của nhân viên có trên trang công khai và trong lịch sử của công ty. */
  async rename({ id, brokerageId }: CurrentUserData, displayName: string, ip: string) {
    const { account, before } = await this.users.rename(id, displayName);
    if (before !== account.displayName) {
      await this.audit.record({
        actorId: id,
        brokerageId,
        action: 'user.rename',
        entity: 'user',
        entityId: id,
        ip,
        // Nhật ký giữ lâu dài: tên của người mua thì không chép vào.
        ...(brokerageId && {
          meta: { changes: [{ field: 'name', from: before, to: account.displayName }] },
        }),
      });
      if (brokerageId) await this.webCache.refresh(['agents', 'listings']);
    }
    return ok({ user: toAuthUser(account) });
  }

  async getPhoto({ id }: CurrentUserData) {
    const user = await this.users.findPhoto(id);
    if (!user) throw notFound();
    return ok({ url: user.image, isShared: user.sharesPhoto });
  }

  async sharePhoto({ id }: CurrentUserData, isShared: boolean) {
    const user = await this.users.sharePhoto(id, isShared);
    return ok({ url: user.image, isShared: user.sharesPhoto });
  }

  async sentMessages({ id }: CurrentUserData, query: CursorPagination) {
    const page = newestPage(await this.users.listSentMessages(id, query), query.limit);
    return {
      ...page,
      data: page.data.map(
        ({
          listing: { deletedAt, ...listing },
          id,
          message,
          tourDate,
          tourPart,
          createdAt,
          replies,
          _count,
          brokerage,
          assignee,
          homeSets: [lastSet],
          ...tour
        }): SentMessage => ({
          id,
          // Có trang công khai, hoặc đã liên hệ thì khách biết tên rồi.
          agentName:
            assignee?.agentProfile?.isPublished ||
            lastSet ||
            tour.tourStartsAt ||
            replies.some(({ fromClient }) => !fromClient)
              ? (assignee?.displayName ?? null)
              : null,
          brokerageName: brokerage?.name ?? null,
          lastHomes: lastSet
            ? { at: lastSet.createdAt.toISOString(), count: lastSet._count.homes }
            : null,
          message,
          tourPart,
          listing: { ...listing, isRemoved: deletedAt !== null },
          tourDate: dayOf(tourDate),
          tour: toTour(tour),
          createdAt: createdAt.toISOString(),
          replies: replies.map(toReply),
          replyCount: _count.replies,
        }),
      ),
    };
  }

  /** Có email, IP và thiết bị nên mỗi lần tải ghi nhật ký. */
  async exportMe({ id, brokerageId }: CurrentUserData, ip: string) {
    const [row, messages, requests] = await Promise.all([
      this.users.findPersonalData(id),
      this.users.findSentMessages(id),
      this.users.findSellerRequests(id),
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
      searchGroup,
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
      savedHomes: savedHomes.map(({ listing, listingId, note, rating, checks, createdAt }) => ({
        listingId,
        ...listing,
        note,
        rating,
        checks: visitChecksSchema.parse(checks),
        savedAt: createdAt.toISOString(),
      })),
      sentMessages: messages.map(
        ({ listing, homeSets, message, tourDate, tourPart, createdAt }) => ({
          ...listing,
          message,
          tourDate: dayOf(tourDate),
          tourPart,
          sentAt: createdAt.toISOString(),
          pickedHomes: homeSets.flatMap(({ homes }) =>
            homes.map((home) => ({ ...home.listing, opinion: home.opinion })),
          ),
        }),
      ),
      sellerRequests: requests.map(({ address, phone, createdAt, replies }) => ({
        address,
        phone,
        sentAt: createdAt.toISOString(),
        messages: replies.map((reply) => ({
          message: reply.message,
          sentAt: reply.createdAt.toISOString(),
        })),
      })),
      priceEmailLocale: priceAlert?.locale ?? null,
      searchGroupJoinedAt: searchGroup?.joinedAt.toISOString() ?? null,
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
