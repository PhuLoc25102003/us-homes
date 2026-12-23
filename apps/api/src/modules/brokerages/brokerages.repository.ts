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

  listNames() {
    return this.prisma.brokerage.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
  }

  /** Email nhân viên đang hoạt động của một công ty. */
  async staffEmails(brokerageId: string, role: 'AGENT' | 'BROKER_ADMIN'): Promise<string[]> {
    const staff = await this.prisma.user.findMany({
      where: { brokerageId, role, deletedAt: null, lockedAt: null },
      select: { email: true },
    });
    return staff.map(({ email }) => email);
  }
}
