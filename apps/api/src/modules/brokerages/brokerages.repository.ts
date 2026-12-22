import { Injectable } from '@nestjs/common';
import type { Brokerage } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

export type SiteBrokerage = Brokerage & { id: string };

@Injectable()
export class BrokeragesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Lấy nhiều nhất `take` công ty, lọc theo `id` nếu có. */
  find(id: string | undefined, take: number): Promise<SiteBrokerage[]> {
    return this.prisma.brokerage.findMany({
      where: { id },
      take,
      select: { id: true, name: true, licenseNumber: true, licenseState: true },
    });
  }
}
