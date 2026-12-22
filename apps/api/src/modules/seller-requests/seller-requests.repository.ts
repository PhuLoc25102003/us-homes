import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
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

  listByBrokerage(brokerageId: string, take: number, cursor?: string) {
    return this.prisma.sellerRequest.findMany({
      where: { brokerageId, ...olderThan(cursor) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: { id: true, address: true, phone: true, createdAt: true },
    });
  }
}
