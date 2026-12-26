import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { dueBy, handledBy, olderThan } from '../../common/base/pagination';
import { REPLY_SELECT } from '../../common/base/replies';
import { contains, phoneDigits, wordsOf } from '../../common/base/text-search';
import { awayOn, dayOf, usToday } from '../../common/base/weeks';
import { LEAD_REPLIES, type InboxQuery, type UpdateFollowUpInput } from '@homes/shared';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

/** Quản lý thấy cả công ty. Agent (`agentId`) thấy việc của mình và việc chưa ai nhận. */
export interface RequestScope {
  brokerageId: string;
  agentId: string | null;
}

const ownWhere = ({ brokerageId, agentId }: RequestScope) =>
  ({
    brokerageId,
    ...(agentId && { OR: [{ assignedAgentId: null }, { assignedAgentId: agentId }] }),
  }) satisfies Prisma.SellerRequestWhereInput;

/** Như `ownWhere`, thêm việc của đồng nghiệp đang nghỉ mà agent này trực thay. */
export const scopeWhere = (scope: RequestScope) => {
  const { brokerageId, agentId } = scope;
  if (!agentId) return ownWhere(scope);
  const assignee = { awayCoverId: agentId, brokerageId, ...awayOn(usToday()) };
  return {
    brokerageId,
    OR: [{ assignedAgentId: null }, { assignedAgentId: agentId }, { assignee }],
  } satisfies Prisma.SellerRequestWhereInput;
};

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

/** Để biết người này đã mở xem việc mới của chủ nhà chưa. */
export const readSelect = (userId: string) =>
  ({
    hasNews: true,
    reads: { where: { userId, isCurrent: true }, select: { userId: true } },
  }) satisfies Prisma.SellerRequestSelect;
export type ReadRow = Prisma.SellerRequestGetPayload<{
  select: ReturnType<typeof readSelect> & { status: true };
}>;

/** Lời nhắn mới nhất, tổng số lời và căn nhà đã đăng. */
export const SALE_SELECT = {
  replies: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: LEAD_REPLIES,
    select: REPLY_SELECT,
  },
  _count: { select: { replies: true } },
  listing: {
    select: {
      id: true,
      addressLine: true,
      city: true,
      state: true,
      postalCode: true,
      priceUsd: true,
      status: true,
      deletedAt: true,
    },
  },
} satisfies Prisma.SellerRequestSelect;
export type SaleRow = Prisma.SellerRequestGetPayload<{ select: typeof SALE_SELECT }>;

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
    userId: string,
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
        senderId: true,
        ...readSelect(userId),
        ...SALE_SELECT,
        assignee: { select: { id: true, displayName: true } },
      },
    });
  }

  countNew(scope: RequestScope): Promise<number> {
    return this.prisma.sellerRequest.count({
      where: { ...scopeWhere(scope), status: 'new' },
    });
  }

  countUnread(scope: RequestScope, userId: string): Promise<number> {
    return this.prisma.sellerRequest.count({
      where: {
        AND: [
          scopeWhere(scope),
          { reads: { none: { userId, isCurrent: true } } },
          { OR: [{ hasNews: true }, { status: 'new' }] },
        ],
      },
    });
  }

  /** `false` khi ngoài phạm vi được xem. */
  async markRead(id: string, scope: RequestScope, userId: string): Promise<boolean> {
    const request = await this.prisma.sellerRequest.findFirst({
      where: { AND: [{ id }, scopeWhere(scope)] },
      select: { id: true },
    });
    if (!request) return false;
    await this.prisma.sellerRequestRead.upsert({
      where: { userId_requestId: { userId, requestId: id } },
      create: { userId, requestId: id },
      update: { readAt: new Date(), isCurrent: true },
      select: { userId: true },
    });
    return true;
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
   * hai agent cùng nhận thì chỉ một người được. Người trực thay không đổi được người phụ trách.
   */
  async assign(id: string, scope: RequestScope, agentId: string | null) {
    const before = await this.prisma.sellerRequest.findFirst({
      where: { id, ...ownWhere(scope) },
      select: { senderId: true, assignee: { select: { id: true, displayName: true } } },
    });
    if (!before) return null;
    const { count } = await this.prisma.sellerRequest.updateMany({
      where: { id, ...ownWhere(scope) },
      data: { assignedAgentId: agentId },
    });
    return count > 0 ? before : null;
  }

  /** `null` khi yêu cầu nằm ngoài phạm vi được xem. */
  async update(id: string, scope: RequestScope, { remindOn, ...data }: UpdateFollowUpInput) {
    const [row] = await this.prisma.sellerRequest.updateManyAndReturn({
      where: { id, ...scopeWhere(scope) },
      data: {
        ...data,
        remindOn: remindOn && new Date(remindOn),
        // Đã gọi điện hay đã xong thì không còn gì chờ đọc.
        ...(data.status && data.status !== 'new' && { hasNews: false }),
      },
      select: { status: true, note: true, remindOn: true },
    });
    return row ? { ...row, remindOn: dayOf(row.remindOn) } : null;
  }
}
