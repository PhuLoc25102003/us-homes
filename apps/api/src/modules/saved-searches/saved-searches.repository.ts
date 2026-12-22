import { Injectable } from '@nestjs/common';
import type { AppLocale, SavedSearchFilters } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ACTIVE, emailable, filtersToWhere } from '../listings/listings.repository';

const newSince = (filters: SavedSearchFilters, since: Date) => ({
  AND: [filtersToWhere(filters), ACTIVE, { listedAt: { gt: since } }],
});

@Injectable()
export class SavedSearchesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  list(userId: string) {
    return this.prisma.savedSearch.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, filters: true, lastViewedAt: true, emailLocale: true },
    });
  }

  count(userId: string): Promise<number> {
    return this.prisma.savedSearch.count({ where: { userId } });
  }

  countNewHomes(filters: SavedSearchFilters, since: Date): Promise<number> {
    return this.prisma.listing.count({ where: newSince(filters, since) });
  }

  /** Số nhà mới được phép nêu trong email. */
  countNewHomesToEmail(
    filters: SavedSearchFilters,
    { since, until, allowsImported }: { since: Date; until: Date; allowsImported: boolean },
  ): Promise<number> {
    return this.prisma.listing.count({
      where: {
        AND: [newSince(filters, since), { listedAt: { lte: until } }, emailable(allowsImported)],
      },
    });
  }

  find(userId: string, filterKey: string): Promise<{ id: string } | null> {
    return this.prisma.savedSearch.findUnique({
      where: { userId_filterKey: { userId, filterKey } },
      select: { id: true },
    });
  }

  /** `upsert` để hai lần bấm cùng lúc vẫn chỉ có một bản. */
  create(userId: string, filters: SavedSearchFilters, filterKey: string): Promise<{ id: string }> {
    return this.prisma.savedSearch.upsert({
      where: { userId_filterKey: { userId, filterKey } },
      create: { userId, filters, filterKey },
      update: {},
      select: { id: true },
    });
  }

  async markViewed(userId: string, id: string): Promise<void> {
    await this.prisma.savedSearch.updateMany({
      where: { id, userId },
      data: { lastViewedAt: new Date() },
    });
  }

  async setEmail(userId: string, id: string, emailLocale: AppLocale | null): Promise<void> {
    await this.prisma.savedSearch.updateMany({ where: { id, userId }, data: { emailLocale } });
  }

  async stopEmails(userId: string): Promise<void> {
    await this.prisma.savedSearch.updateMany({ where: { userId }, data: { emailLocale: null } });
  }

  /** Người nhận chưa được xét từ mốc `before`, theo thứ tự id để đọc từng trang. */
  usersToEmail(before: Date, afterId: string, take: number) {
    return this.prisma.user.findMany({
      where: {
        id: { gt: afterId },
        emailVerified: true,
        deletedAt: null,
        lockedAt: null,
        savedSearches: {
          some: { emailLocale: { not: null } },
          none: { emailCheckedAt: { gte: before } },
        },
      },
      orderBy: { id: 'asc' },
      take,
      select: {
        id: true,
        email: true,
        savedSearches: {
          where: { emailLocale: { not: null } },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            filters: true,
            lastViewedAt: true,
            emailLocale: true,
            emailCheckedAt: true,
          },
        },
      },
    });
  }

  /** `false` khi một instance khác vừa nhận người này: câu UPDATE khoá dòng nên chỉ một bên thắng. */
  async claim(ids: string[], before: Date, now: Date): Promise<boolean> {
    const { count } = await this.prisma.savedSearch.updateMany({
      where: {
        id: { in: ids },
        OR: [{ emailCheckedAt: null }, { emailCheckedAt: { lt: before } }],
      },
      data: { emailCheckedAt: now },
    });
    return count > 0;
  }

  /** Trả lại mốc cũ khi gửi hỏng, để lần chạy sau gửi lại. */
  async release(searches: { id: string; emailCheckedAt: Date | null }[]): Promise<void> {
    await this.prisma.$transaction(
      searches.map(({ id, emailCheckedAt }) =>
        this.prisma.savedSearch.updateMany({ where: { id }, data: { emailCheckedAt } }),
      ),
    );
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.savedSearch.deleteMany({ where: { id, userId } });
  }
}
