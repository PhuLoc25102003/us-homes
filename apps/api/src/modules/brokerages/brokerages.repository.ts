import { Injectable } from '@nestjs/common';
import {
  OWN_LISTING_SOURCES,
  type Assignee,
  type Brokerage,
  type BrokerageSize,
  type OwnBrokerage,
} from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { contains, escapeLike } from '../../common/base/text-search';
import { dayOf, usToday } from '../../common/base/weeks';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const OWN_SELECT = {
  name: true,
  licenseNumber: true,
  licenseState: true,
  autoAssign: true,
} as const;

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

  findOwn(id: string): Promise<OwnBrokerage | null> {
    return this.prisma.brokerage.findUnique({ where: { id }, select: OWN_SELECT });
  }

  /**
   * Agent đang đi làm có ít khách chưa đóng nhất; bằng nhau thì người lâu chưa có khách mới. `mfaOnly`: bỏ
   * qua người chưa bật xác thực hai lớp, vì họ chưa mở được hộp thư. `null` khi công ty không bật tự giao.
   */
  async nextAgent(
    brokerageId: string,
    mfaOnly: boolean,
  ): Promise<{ id: string; email: string } | null> {
    const today = dayOf(usToday());
    const [agent] = await this.prisma.$queryRaw<{ id: string; email: string }[]>`
      SELECT u.id, u.email
      FROM "User" u
      JOIN "Brokerage" b ON b.id = u."brokerageId"
      WHERE b.id = ${brokerageId} AND b."autoAssign" AND u.role = 'AGENT' AND (u."mfaEnabled" OR NOT ${mfaOnly})
        AND u."deletedAt" IS NULL AND u."lockedAt" IS NULL
        AND (u."awayUntil" IS NULL OR u."awayUntil" < ${today}::date OR u."awayFrom" > ${today}::date)
      ORDER BY
        (SELECT count(*) FROM "Lead" l
          WHERE l."assignedAgentId" = u.id AND l.status <> 'closed')
        + (SELECT count(*) FROM "SellerRequest" s
          WHERE s."assignedAgentId" = u.id AND s.status <> 'closed'),
        greatest(
          (SELECT max(l."createdAt") FROM "Lead" l WHERE l."assignedAgentId" = u.id),
          (SELECT max(s."createdAt") FROM "SellerRequest" s WHERE s."assignedAgentId" = u.id)
        ) NULLS FIRST,
        u.id
      LIMIT 1
    `;
    return agent ?? null;
  }

  /**
   * Trả giá trị trước khi đổi. Nhà do công ty tự đăng ghi sẵn tên công ty, nên đổi theo: quảng cáo
   * phải ghi tên hiện tại. Nhà mang tên khác (đăng hộ, từ MLS) thì giữ nguyên.
   */
  update(id: string, data: Omit<OwnBrokerage, 'autoAssign'> & Partial<OwnBrokerage>) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.brokerage.findUniqueOrThrow({
        where: { id },
        select: OWN_SELECT,
      });
      await tx.brokerage.update({ where: { id }, data, select: { id: true } });
      if (before.name !== data.name) {
        await tx.listing.updateMany({
          where: {
            brokerageId: id,
            listingBrokerageName: before.name,
            source: { in: OWN_LISTING_SOURCES },
          },
          data: { listingBrokerageName: data.name },
        });
      }
      return before;
    });
  }

  count(text: string): Promise<number> {
    return this.prisma.brokerage.count({ where: text ? { name: contains(text) } : {} });
  }

  /**
   * Nhiều nhà đang bán nhất đứng đầu. Xếp và cắt trang trong database: Prisma không xếp được theo số
   * nhà có điều kiện. Điều kiện của nhà giống `HOME_FOR_SALE` trong `users.repository.ts`.
   */
  sizes(text: string, skip: number, take: number): Promise<BrokerageSize[]> {
    return this.prisma.$queryRaw<BrokerageSize[]>`
      SELECT b.id, b.name,
        (SELECT count(*)::int FROM "User" u
          WHERE u."brokerageId" = b.id AND u."deletedAt" IS NULL
            AND u.role IN ('AGENT', 'BROKER_ADMIN')) AS staff,
        (SELECT count(*)::int FROM "Listing" l
          WHERE l."brokerageId" = b.id AND l."deletedAt" IS NULL AND l.status = 'active'
            AND l.source = ANY(${OWN_LISTING_SOURCES})) AS "homesForSale"
      FROM "Brokerage" b
      WHERE b.name ILIKE ${`%${escapeLike(text)}%`}
      ORDER BY "homesForSale" DESC, b.name, b.id
      LIMIT ${take} OFFSET ${skip}
    `;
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
