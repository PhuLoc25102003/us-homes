import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
import type { LeadStatus, UpdateFollowUpInput } from '@homes/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class SellerRequestsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  create(data: Prisma.SellerRequestUncheckedCreateInput): Promise<{ id: string }> {
    return this.prisma.sellerRequest.create({ data, select: { id: true } });
  }

  listByBrokerage(
    brokerageId: string,
    status: LeadStatus | undefined,
    take: number,
    cursor?: string,
  ) {
    return this.prisma.sellerRequest.findMany({
      where: { brokerageId, status, ...olderThan(cursor) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: { id: true, address: true, phone: true, status: true, note: true, createdAt: true },
    });
  }

  countNew(brokerageId: string): Promise<number> {
    return this.prisma.sellerRequest.count({ where: { brokerageId, status: 'new' } });
  }

  /** `null` khi công ty không có yêu cầu này. */
  async update(id: string, brokerageId: string, data: UpdateFollowUpInput) {
    const [row] = await this.prisma.sellerRequest.updateManyAndReturn({
      where: { id, brokerageId },
      data,
      select: { status: true, note: true },
    });
    return row ?? null;
  }
}
