import { Injectable } from '@nestjs/common';
import type { SavedSearchFilters } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ACTIVE, filtersToWhere } from '../listings/listings.repository';

@Injectable()
export class SavedSearchesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  list(userId: string) {
    return this.prisma.savedSearch.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, filters: true, lastViewedAt: true },
    });
  }

  count(userId: string): Promise<number> {
    return this.prisma.savedSearch.count({ where: { userId } });
  }

  countNewHomes(filters: SavedSearchFilters, since: Date): Promise<number> {
    return this.prisma.listing.count({
      where: { AND: [filtersToWhere(filters), ACTIVE, { listedAt: { gt: since } }] },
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

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.savedSearch.deleteMany({ where: { id, userId } });
  }
}
