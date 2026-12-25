import { Injectable } from '@nestjs/common';
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_TYPES,
  IMPORTANT_ACTIONS,
  type ActivityQuery,
  type CursorPagination,
} from '@homes/shared';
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
const actionsOf = (type: ActivityQuery['type']): string[] => {
  if (type === 'important') return [...IMPORTANT_ACTIONS];
  const types = type ? [type] : ACTIVITY_TYPES.filter((name) => name !== 'views');
  return types.flatMap((name) => [...ACTIVITY_ACTIONS[name]]);
};

type Filter = Pick<ActivityQuery, 'type' | 'personId' | 'days'>;

/** `brokerageId` là `null` thì lấy mọi công ty. */
const whereOf = ({ type, personId, days }: Filter, brokerageId: string | null) =>
  ({
    action: { in: actionsOf(type) },
    ...(brokerageId && { brokerageId }),
    ...(days && { createdAt: { gte: new Date(Date.now() - days * 86_400_000) } }),
    ...(personId && { OR: [{ actorId: personId }, { entity: 'user', entityId: personId }] }),
  }) satisfies Prisma.AuditLogWhereInput;

const NEWEST = [
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.AuditLogOrderByWithRelationInput[];

@Injectable()
export class ActivityRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  count(filter: Filter, brokerageId: string | null) {
    return this.prisma.auditLog.count({ where: whereOf(filter, brokerageId) });
  }

  list(filter: Filter, brokerageId: string | null, skip: number, take: number) {
    return this.prisma.auditLog.findMany({
      where: whereOf(filter, brokerageId),
      orderBy: NEWEST,
      skip,
      take,
      select: SELECT,
    });
  }

  /** Lượt mở xem không phải là thay đổi của căn nhà. */
  ofListing(listingId: string, { cursor, limit }: CursorPagination) {
    return this.prisma.auditLog.findMany({
      where: {
        action: { in: actionsOf(undefined) },
        entity: 'listing',
        entityId: listingId,
        ...olderThan(cursor),
      },
      orderBy: NEWEST,
      take: limit + 1,
      select: SELECT,
    });
  }

  /** Tính cả người và nhà đã xoá: lịch sử vẫn phải đọc được. */
  async findNames(
    userIds: string[],
    listingIds: string[],
    contacts: { leadIds: string[]; sellerIds: string[]; brokerageId: string } | null,
  ) {
    const [users, listings, clients, sellers] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, displayName: true, deletedAt: true },
      }),
      this.prisma.listing.findMany({
        where: { id: { in: listingIds } },
        select: { id: true, addressLine: true, deletedAt: true },
      }),
      contacts
        ? this.prisma.lead.findMany({
            where: { id: { in: contacts.leadIds }, brokerageId: contacts.brokerageId },
            select: { id: true, listing: { select: { addressLine: true } } },
          })
        : [],
      contacts
        ? this.prisma.sellerRequest.findMany({
            where: { id: { in: contacts.sellerIds }, brokerageId: contacts.brokerageId },
            select: { id: true },
          })
        : [],
    ]);
    return {
      clients: new Map(
        clients.map(({ id, listing }) => [id, { label: listing.addressLine, isDeleted: false }]),
      ),
      // Địa chỉ ở đây là nhà riêng của khách, nên không đưa ra.
      sellers: new Map(sellers.map(({ id }) => [id, { label: '', isDeleted: false }])),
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
