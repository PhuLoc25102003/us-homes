import { Injectable } from '@nestjs/common';
import type { Assignee, Brokerage } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

export type SiteBrokerage = Brokerage & { id: string };
export type AssigneeRow = Assignee & { email: string };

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

  /** Người giao việc được, của một công ty hoặc của mọi công ty khi `brokerageId` là `null`. */
  async listAssignees(brokerageId: string | null, id?: string): Promise<AssigneeRow[]> {
    const rows = await this.prisma.user.findMany({
      where: {
        id,
        brokerageId: brokerageId ?? { not: null },
        role: { in: ['AGENT', 'BROKER_ADMIN'] },
        deletedAt: null,
        lockedAt: null,
      },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        displayName: true,
        email: true,
        brokerage: { select: { id: true, name: true } },
      },
    });
    return rows.flatMap(({ brokerage, displayName, ...row }) =>
      brokerage
        ? [{ ...row, name: displayName, brokerageId: brokerage.id, brokerageName: brokerage.name }]
        : [],
    );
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
