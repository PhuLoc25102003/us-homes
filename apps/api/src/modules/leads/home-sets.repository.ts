import { Injectable } from '@nestjs/common';
import type { CreateHomeSetInput, HomeOpinionInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import { ACTIVE, cardSelect } from '../listings/listings.repository';
import { sameClient, type ClientContact, type LeadScope } from './leads.repository';

/** Link còn hạn. Tin đã đóng là khách đã mua hoặc thôi tìm. */
const openSet = (tokenHash: string) =>
  ({
    tokenHash,
    expiresAt: { gt: new Date() },
    lead: { status: { not: 'closed' } },
  }) satisfies Prisma.HomeSetWhereInput;

const LEAD_HANDLER = {
  brokerageId: true,
  assignee: { select: HANDLER_SELECT },
} satisfies Prisma.LeadSelect;

@Injectable()
export class HomeSetsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Số nhà đang bán mà nhân viên này thấy ở trang quản lý. */
  countSendable(ids: string[], user: { id: string; brokerageId: string | null }) {
    return this.prisma.listing.count({
      where: {
        ...ACTIVE,
        id: { in: ids },
        OR: [
          { agentId: user.id },
          ...(user.brokerageId ? [{ brokerageId: user.brokerageId }] : []),
        ],
      },
    });
  }

  create(
    leadId: string,
    { listingIds, message }: CreateHomeSetInput,
    { tokenHash, expiresAt }: { tokenHash: string; expiresAt: Date },
  ) {
    return this.prisma.homeSet.create({
      data: {
        leadId,
        message,
        tokenHash,
        expiresAt,
        homes: { create: listingIds.map((listingId, position) => ({ listingId, position })) },
      },
      select: {
        lead: {
          select: {
            email: true,
            locale: true,
            assignee: { select: { displayName: true } },
            brokerage: { select: { name: true } },
          },
        },
      },
    });
  }

  /** Mọi bộ nhà đã gửi cho khách này, mới nhất trước. */
  list(scope: LeadScope, contact: ClientContact, cursor: string | undefined, take: number) {
    return this.prisma.homeSet.findMany({
      where: { AND: [{ lead: { AND: [scope, sameClient(contact)] } }, olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: {
        id: true,
        message: true,
        createdAt: true,
        openedAt: true,
        homes: {
          orderBy: { position: 'asc' },
          select: {
            opinion: true,
            listing: {
              select: {
                id: true,
                addressLine: true,
                city: true,
                state: true,
                postalCode: true,
                deletedAt: true,
              },
            },
          },
        },
      },
    });
  }

  findOpen(tokenHash: string) {
    return this.prisma.homeSet.findFirst({
      where: openSet(tokenHash),
      select: {
        id: true,
        message: true,
        lead: { select: { id: true, ...LEAD_HANDLER } },
        homes: {
          where: { listing: { deletedAt: null } },
          orderBy: { position: 'asc' },
          select: { opinion: true, listing: { select: cardSelect() } },
        },
      },
    });
  }

  async markOpened(id: string): Promise<void> {
    await this.prisma.homeSet.updateMany({
      where: { id, openedAt: null },
      data: { openedAt: new Date() },
    });
  }

  /** `null` khi link hết chạy hoặc nhà không có trong bộ. `isFirst`: khách trả lời lần đầu. */
  async setOpinion(tokenHash: string, { listingId, opinion }: Omit<HomeOpinionInput, 'token'>) {
    const { count } = await this.prisma.homeSetItem.updateMany({
      where: { listingId, set: openSet(tokenHash), listing: { deletedAt: null } },
      data: { opinion },
    });
    if (count === 0) return null;
    const first = await this.prisma.homeSet.updateMany({
      where: { tokenHash, answeredAt: null },
      data: { answeredAt: new Date() },
    });
    const set = await this.prisma.homeSet.findUniqueOrThrow({
      where: { tokenHash },
      select: { lead: { select: { id: true, ...LEAD_HANDLER } } },
    });
    return { lead: set.lead, isFirst: first.count > 0 };
  }
}
