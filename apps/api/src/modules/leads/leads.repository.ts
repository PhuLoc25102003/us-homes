import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { handledBy, olderThan } from '../../common/base/pagination';
import type { InboxQuery, UpdateFollowUpInput } from '@homes/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const LEAD_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  message: true,
  tourDate: true,
  tourPart: true,
  status: true,
  note: true,
  createdAt: true,
  assignee: { select: { id: true, displayName: true } },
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
} satisfies Prisma.LeadSelect;

/** Agent chỉ thấy lead được giao; quản lý công ty thấy lead của cả công ty. */
export type LeadScope = { assignedAgentId: string } | { brokerageId: string };

@Injectable()
export class LeadsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Agent và công ty của listing, để giao lead và báo tin. `null` nếu listing không còn. */
  findListingOwner(listingId: string) {
    return this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      select: {
        agentId: true,
        brokerageId: true,
        addressLine: true,
        city: true,
        state: true,
        agent: { select: { email: true, deletedAt: true, lockedAt: true } },
      },
    });
  }

  create(data: Prisma.LeadUncheckedCreateInput): Promise<{ id: string }> {
    return this.prisma.lead.create({ data, select: { id: true } });
  }

  list(scope: LeadScope, { status, agentId, cursor, limit }: InboxQuery) {
    return this.prisma.lead.findMany({
      where: { AND: [scope, { status }, handledBy(agentId), olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: LEAD_SELECT,
    });
  }

  countNew(scope: LeadScope): Promise<number> {
    return this.prisma.lead.count({ where: { ...scope, status: 'new' } });
  }

  /** Chỉ trong công ty `brokerageId`. `null` khi công ty không có lead này. */
  async assign(id: string, brokerageId: string, agentId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, brokerageId },
      select: {
        tourDate: true,
        assignee: { select: { id: true, displayName: true } },
        listing: { select: { addressLine: true, city: true, state: true } },
      },
    });
    if (!lead) return null;
    await this.prisma.lead.updateMany({
      where: { id, brokerageId },
      data: { assignedAgentId: agentId },
    });
    return lead;
  }

  /** `null` khi không có lead này trong phạm vi được xem. */
  async update(id: string, scope: LeadScope, data: UpdateFollowUpInput) {
    const [row] = await this.prisma.lead.updateManyAndReturn({
      where: { id, ...scope },
      data,
      select: { status: true, note: true },
    });
    return row ?? null;
  }
}
