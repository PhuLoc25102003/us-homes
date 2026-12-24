import { Injectable } from '@nestjs/common';
import { ACTIVITY_ACTIONS, ACTIVITY_TYPES, type ActivityQuery } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const SELECT = {
  id: true,
  action: true,
  actorId: true,
  entity: true,
  entityId: true,
  meta: true,
  createdAt: true,
} satisfies Prisma.AuditLogSelect;

/** Lượt mở xem dữ liệu rất nhiều, chỉ lấy khi hỏi đúng nhóm đó. */
const actionsOf = (type: ActivityQuery['type']): string[] =>
  (type ? [type] : ACTIVITY_TYPES.filter((name) => name !== 'views')).flatMap((name) => [
    ...ACTIVITY_ACTIONS[name],
  ]);

@Injectable()
export class ActivityRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** `brokerageId` là `null` thì lấy mọi công ty. */
  list(
    { type, personId, cursor, limit }: ActivityQuery,
    { brokerageId, listingId }: { brokerageId: string | null; listingId?: string },
  ) {
    return this.prisma.auditLog.findMany({
      where: {
        action: { in: actionsOf(type) },
        ...(brokerageId && { brokerageId }),
        ...(listingId && { entity: 'listing', entityId: listingId }),
        AND: [
          personId ? { OR: [{ actorId: personId }, { entity: 'user', entityId: personId }] } : {},
          olderThan(cursor),
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: SELECT,
    });
  }

  /** Tính cả người và nhà đã xoá: lịch sử vẫn phải đọc được. */
  async findNames(
    userIds: string[],
    listingIds: string[],
    leads: { ids: string[]; brokerageId: string } | null,
  ) {
    const [users, listings, clients] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, displayName: true, deletedAt: true },
      }),
      this.prisma.listing.findMany({
        where: { id: { in: listingIds } },
        select: { id: true, addressLine: true, deletedAt: true },
      }),
      leads
        ? this.prisma.lead.findMany({
            where: { id: { in: leads.ids }, brokerageId: leads.brokerageId },
            select: { id: true },
          })
        : [],
    ]);
    return {
      clients: new Map(clients.map(({ id }) => [id, { label: '', isDeleted: false }])),
      users: new Map(
        users.map((row) => [row.id, { label: row.displayName, isDeleted: row.deletedAt !== null }]),
      ),
      listings: new Map(
        listings.map((row) => [
          row.id,
          { label: row.addressLine, isDeleted: row.deletedAt !== null },
        ]),
      ),
    };
  }
}
