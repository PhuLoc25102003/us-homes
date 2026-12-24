import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { dueBy, handledBy, olderThan } from '../../common/base/pagination';
import { contains, phoneDigits, wordsOf } from '../../common/base/text-search';
import { dayOf, usToday } from '../../common/base/weeks';
import type { InboxQuery, UpdateFollowUpInput } from '@homes/shared';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

/** Quản lý thấy cả công ty. Agent (`agentId`) thấy việc của mình và việc chưa ai nhận. */
export interface RequestScope {
  brokerageId: string;
  agentId: string | null;
}

export const scopeWhere = ({ brokerageId, agentId }: RequestScope) =>
  ({
    brokerageId,
    ...(agentId && { OR: [{ assignedAgentId: null }, { assignedAgentId: agentId }] }),
  }) satisfies Prisma.SellerRequestWhereInput;

/** Mọi từ phải có trong địa chỉ, hoặc cả dòng là một phần số điện thoại. */
function matching(text = ''): Prisma.SellerRequestWhereInput {
  const words = wordsOf(text);
  if (words.length === 0) return {};
  const digits = phoneDigits(text);
  return {
    OR: [
      { AND: words.map((word) => ({ address: contains(word) })) },
      ...(digits ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

@Injectable()
export class SellerRequestsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  create(data: Prisma.SellerRequestUncheckedCreateInput): Promise<{ id: string }> {
    return this.prisma.sellerRequest.create({ data, select: { id: true } });
  }

  list(
    scope: RequestScope,
    { status, agentId, due, cursor, limit, text }: InboxQuery & { text?: string },
  ) {
    return this.prisma.sellerRequest.findMany({
      where: {
        AND: [
          scopeWhere(scope),
          { status },
          due ? dueBy(usToday()) : {},
          handledBy(agentId),
          matching(text),
          olderThan(cursor),
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        address: true,
        phone: true,
        status: true,
        note: true,
        remindOn: true,
        createdAt: true,
        assignee: { select: { id: true, displayName: true } },
      },
    });
  }

  countNew(scope: RequestScope): Promise<number> {
    return this.prisma.sellerRequest.count({
      where: { ...scopeWhere(scope), status: 'new' },
    });
  }

  countDue(scope: RequestScope): Promise<number> {
    return this.prisma.sellerRequest.count({
      where: { ...scopeWhere(scope), ...dueBy(usToday()) },
    });
  }

  /** Số yêu cầu theo tuần, khoá là thứ Hai dạng `2026-12-21`. */
  async countByWeek({ brokerageId, agentId }: RequestScope, from: Date) {
    const mine = agentId
      ? Prisma.sql`AND ("assignedAgentId" IS NULL OR "assignedAgentId" = ${agentId})`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<{ week: string; count: number }[]>`
      SELECT to_char(date_trunc('week', "createdAt"), 'YYYY-MM-DD') AS week, count(*)::int AS count
      FROM "SellerRequest" WHERE "brokerageId" = ${brokerageId} ${mine} AND "createdAt" >= ${from}
      GROUP BY 1
    `;
    return new Map(rows.map(({ week, count }) => [week, count]));
  }

  /**
   * Đổi người phụ trách. `null` khi yêu cầu nằm ngoài phạm vi: phạm vi được xét lại ngay lúc ghi, nên
   * hai agent cùng nhận thì chỉ một người được.
   */
  async assign(id: string, scope: RequestScope, agentId: string | null) {
    const before = await this.prisma.sellerRequest.findFirst({
      where: { id, ...scopeWhere(scope) },
      select: { assignee: { select: { id: true, displayName: true } } },
    });
    if (!before) return null;
    const { count } = await this.prisma.sellerRequest.updateMany({
      where: { id, ...scopeWhere(scope) },
      data: { assignedAgentId: agentId },
    });
    return count > 0 ? before : null;
  }

  /** `null` khi yêu cầu nằm ngoài phạm vi được xem. */
  async update(id: string, scope: RequestScope, { remindOn, ...data }: UpdateFollowUpInput) {
    const [row] = await this.prisma.sellerRequest.updateManyAndReturn({
      where: { id, ...scopeWhere(scope) },
      data: { ...data, remindOn: remindOn && new Date(remindOn) },
      select: { status: true, note: true, remindOn: true },
    });
    return row ? { ...row, remindOn: dayOf(row.remindOn) } : null;
  }
}
