import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const LEAD_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  message: true,
  createdAt: true,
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

@Injectable()
export class LeadsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Agent và công ty của listing, để giao lead. `null` nếu listing không còn. */
  findListingOwner(listingId: string) {
    return this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      select: { agentId: true, brokerageId: true },
    });
  }

  create(data: Prisma.LeadUncheckedCreateInput): Promise<{ id: string }> {
    return this.prisma.lead.create({ data, select: { id: true } });
  }

  /** Agent chỉ thấy lead được giao; quản lý công ty thấy lead của cả công ty. */
  list(scope: { agentId: string } | { brokerageId: string }, take: number, cursor?: string) {
    const where: Prisma.LeadWhereInput =
      'agentId' in scope ? { assignedAgentId: scope.agentId } : { brokerageId: scope.brokerageId };
    return this.prisma.lead.findMany({
      where: { AND: [where, olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: LEAD_SELECT,
    });
  }
}
