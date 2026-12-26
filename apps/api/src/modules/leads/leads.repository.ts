import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { REPLY_SELECT } from '../../common/base/replies';
import { decodeCursor, dueBy, handledBy, olderThan } from '../../common/base/pagination';
import { contains, phoneDigits, wordsOf } from '../../common/base/text-search';
import { dayOf, usToday } from '../../common/base/weeks';
import {
  LEAD_REPLIES,
  TOUR_PARTS,
  timeZoneSchema,
  tourPartSchema,
  type InboxQuery,
  type Tour,
  type TourQuery,
  type UpdateLeadInput,
} from '@homes/shared';
import { Prisma } from '../../generated/prisma/client';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { mergeThread, placeLead } from './place-lead.repository';

/** Buổi khách muốn đến và giờ đã chốt. */
export const TOUR_SELECT = {
  tourDate: true,
  tourPart: true,
  tourStartsAt: true,
  tourTimeZone: true,
  tourReply: true,
  tourReplyNote: true,
} satisfies Prisma.LeadSelect;

type TourRow = Prisma.LeadGetPayload<{ select: typeof TOUR_SELECT }>;

/** `null` khi chưa chốt giờ. */
export function toTour({
  tourStartsAt,
  tourTimeZone,
  tourReply,
  tourReplyNote,
}: Omit<TourRow, 'tourDate' | 'tourPart'>): Tour | null {
  if (!tourStartsAt) return null;
  return {
    startsAt: tourStartsAt.toISOString(),
    timeZone: timeZoneSchema.parse(tourTimeZone),
    reply: tourReply,
    replyNote: tourReplyNote,
  };
}

/**
 * Tin của người này: gửi lúc đang đăng nhập, hoặc gửi bằng email của họ. `verifiedEmail` phải là email
 * đã xác minh, vì form không cần đăng nhập nên ai cũng gõ được địa chỉ của người khác.
 */
const sentBy = (userId: string, verifiedEmail: string | null): Prisma.LeadWhereInput => ({
  OR: [{ senderId: userId }, ...(verifiedEmail ? [{ email: verifiedEmail }] : [])],
});

/** Như `sentBy`, tự tìm email đã xác minh của người này. */
export async function sentByUser(
  prisma: PrismaService,
  userId: string,
): Promise<Prisma.LeadWhereInput> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null, emailVerified: true },
    select: { email: true },
  });
  return sentBy(userId, user?.email ?? null);
}

/**
 * Khách đang dùng web: đã đăng nhập, hoặc cầm link trong mail gửi tới `email`. Người cầm link chỉ thấy
 * những tin gửi bằng đúng email đó, trong đúng cuộc trò chuyện đó.
 */
export type ClientKey = { userId: string } | { threadId: string; email: string };

export const sentByClient = async (
  prisma: PrismaService,
  client: ClientKey,
): Promise<Prisma.LeadWhereInput> =>
  'userId' in client ? sentByUser(prisma, client.userId) : client;

/** Các lời trả lời mới nhất của một tin, và tổng số lời. */
export const THREAD_SELECT = {
  replies: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: LEAD_REPLIES,
    select: REPLY_SELECT,
  },
  _count: { select: { replies: true } },
} satisfies Prisma.LeadSelect;

const LEAD_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  contactConsent: true,
  message: true,
  ...TOUR_SELECT,
  status: true,
  outcome: true,
  note: true,
  remindOn: true,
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

/** Tin trong hộp thư, kèm lời đã trả lời. */
const INBOX_SELECT = {
  ...LEAD_SELECT,
  ...THREAD_SELECT,
} satisfies Prisma.LeadSelect;

type LeadRow = Prisma.LeadGetPayload<{ select: typeof LEAD_SELECT }>;

const OWNER_SELECT = {
  agentId: true,
  brokerageId: true,
  addressLine: true,
  city: true,
  state: true,
  agent: { select: HANDLER_SELECT },
} satisfies Prisma.ListingSelect;

/** Agent chỉ thấy lead được giao; quản lý công ty thấy lead của cả công ty. */
export type OwnLeadScope = { assignedAgentId: string } | { brokerageId: string };
/** Kèm khách của người mình trực thay, xem `workScopeOf`. */
export type LeadScope = OwnLeadScope | { AND: Prisma.LeadWhereInput[] };

const scopeSql = (scope: OwnLeadScope) =>
  'brokerageId' in scope
    ? Prisma.sql`"brokerageId" = ${scope.brokerageId}`
    : Prisma.sql`"assignedAgentId" = ${scope.assignedAgentId}`;

export type ClientContact = Pick<LeadRow, 'id' | 'email' | 'phone'>;

/** Cùng email hoặc số điện thoại là cùng một khách. Luôn gồm chính tin `id`. */
export const sameClient = ({ id, email, phone }: ClientContact) =>
  ({
    OR: [{ id }, ...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])],
  }) satisfies Prisma.LeadWhereInput;

/** Mọi từ phải có trong tên, email hay địa chỉ nhà, hoặc cả dòng là một phần số điện thoại. */
export function matching(text = ''): Prisma.LeadWhereInput {
  const words = wordsOf(text);
  if (words.length === 0) return {};
  const digits = phoneDigits(text);
  return {
    OR: [
      {
        AND: words.map(contains).map((word) => ({
          OR: [
            { name: word },
            { email: word },
            { listing: { addressLine: word } },
            { listing: { city: word } },
            { listing: { state: word } },
            { listing: { postalCode: word } },
          ],
        })),
      },
      ...(digits ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

/** Đọc cursor của danh sách buổi hẹn: ngày, buổi trong ngày, giờ đã chốt (chưa chốt đứng sau), rồi `id`. */
function laterTours(cursor?: string): Prisma.LeadWhereInput {
  const { d, p, s, id } = (cursor && decodeCursor(cursor)) || {};
  const day = new Date(typeof d === 'string' ? d : NaN);
  const part = tourPartSchema.safeParse(p).data;
  if (Number.isNaN(day.getTime()) || !part || typeof id !== 'string') return {};
  const startsAt = typeof s === 'string' && s ? new Date(s) : null;
  if (startsAt && Number.isNaN(startsAt.getTime())) return {};
  const samePart = { tourDate: day, tourPart: part };
  return {
    OR: [
      { tourDate: { gt: day } },
      { tourDate: day, tourPart: { in: TOUR_PARTS.slice(TOUR_PARTS.indexOf(part) + 1) } },
      { ...samePart, tourStartsAt: startsAt, id: { gt: id } },
      ...(startsAt
        ? [
            { ...samePart, tourStartsAt: { gt: startsAt } },
            { ...samePart, tourStartsAt: null },
          ]
        : []),
    ],
  };
}

@Injectable()
export class LeadsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Agent và công ty của listing, để giao lead và báo tin. `null` nếu listing không còn. */
  findListingOwner(listingId: string) {
    return this.prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      select: OWNER_SELECT,
    });
  }

  create(data: Prisma.LeadUncheckedCreateInput): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({ data, select: { id: true } });
      await placeLead(tx, lead.id);
      return lead;
    });
  }

  /** Nhà còn trong danh sách mà nhân viên này thấy ở trang quản lý. */
  findStaffListing(id: string, user: { id: string; brokerageId: string | null }) {
    return this.prisma.listing.findFirst({
      where: {
        id,
        deletedAt: null,
        OR: [
          { agentId: user.id },
          ...(user.brokerageId ? [{ brokerageId: user.brokerageId }] : []),
        ],
      },
      select: OWNER_SELECT,
    });
  }

  list(
    scope: LeadScope,
    { status, agentId, due, cursor, limit, text }: InboxQuery & { text?: string },
    client?: ClientContact,
  ) {
    return this.prisma.lead.findMany({
      where: {
        AND: [
          scope,
          { status },
          client ? sameClient(client) : {},
          due ? dueBy(usToday()) : {},
          handledBy(agentId),
          matching(text),
          olderThan(cursor),
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: INBOX_SELECT,
    });
  }

  /** `null` khi ngoài phạm vi được xem. */
  find(id: string, scope: LeadScope) {
    return this.prisma.lead.findFirst({
      where: { AND: [{ id }, scope] },
      select: INBOX_SELECT,
    });
  }

  /** `null` khi ngoài phạm vi được xem. */
  findClient(id: string, scope: LeadScope) {
    return this.prisma.lead.findFirst({
      where: { AND: [{ id }, scope] },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        listing: LEAD_SELECT.listing,
      },
    });
  }

  /** Buổi hẹn từ ngày `from`, gần nhất trước. Tin đã đóng là hẹn đã xong hoặc đã huỷ. */
  tours(scope: LeadScope, from: Date, { agentId, cursor, limit }: TourQuery) {
    return this.prisma.lead.findMany({
      where: {
        AND: [
          scope,
          { tourDate: { gte: from }, status: { not: 'closed' } },
          handledBy(agentId),
          laterTours(cursor),
        ],
      },
      orderBy: [
        { tourDate: 'asc' },
        { tourPart: 'asc' },
        { tourStartsAt: { sort: 'asc', nulls: 'last' } },
        { id: 'asc' },
      ],
      take: limit + 1,
      select: INBOX_SELECT,
    });
  }

  forExport(scope: OwnLeadScope, take: number) {
    return this.prisma.lead.findMany({
      where: scope,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: LEAD_SELECT,
    });
  }

  countNew(scope: LeadScope): Promise<number> {
    return this.prisma.lead.count({ where: { ...scope, status: 'new' } });
  }

  countDue(scope: LeadScope): Promise<number> {
    return this.prisma.lead.count({ where: { ...scope, ...dueBy(usToday()) } });
  }

  countTours(scope: LeadScope, from: Date, before: Date): Promise<number> {
    return this.prisma.lead.count({
      where: { ...scope, tourDate: { gte: from, lt: before }, status: { not: 'closed' } },
    });
  }

  /** Số tin theo tuần, khoá là thứ Hai dạng `2026-12-21`. Tuần không có tin thì không có khoá. */
  async countByWeek(scope: OwnLeadScope, from: Date): Promise<Map<string, number>> {
    const rows = await this.prisma.$queryRaw<{ week: string; count: number }[]>`
      SELECT to_char(date_trunc('week', "createdAt"), 'YYYY-MM-DD') AS week, count(*)::int AS count
      FROM "Lead" WHERE ${scopeSql(scope)} AND "createdAt" >= ${from}
      GROUP BY 1
    `;
    return new Map(rows.map(({ week, count }) => [week, count]));
  }

  /** Trung vị của các tin nhận từ `from` và đã trả lời. */
  async medianReplyMinutes(scope: OwnLeadScope, from: Date): Promise<number | null> {
    const [row] = await this.prisma.$queryRaw<{ minutes: number | null }[]>`
      SELECT (percentile_cont(0.5) WITHIN GROUP (
        ORDER BY extract(epoch FROM "firstRepliedAt" - "createdAt") / 60
      ))::float8 AS minutes
      FROM "Lead"
      WHERE ${scopeSql(scope)} AND "createdAt" >= ${from} AND "firstRepliedAt" IS NOT NULL
    `;
    return row?.minutes ?? null;
  }

  /** Khách nhắn từ `from` đi được tới đâu. Mỗi số đếm trên cùng nhóm khách đó. */
  async funnel(scope: OwnLeadScope, from: Date) {
    const where = { ...scope, createdAt: { gte: from } };
    const [wrote, answered, toured, bought] = await Promise.all([
      this.prisma.lead.count({ where }),
      this.prisma.lead.count({ where: { ...where, status: { not: 'new' } } }),
      this.prisma.lead.count({ where: { ...where, tourStartsAt: { not: null } } }),
      this.prisma.lead.count({ where: { ...where, status: 'closed', outcome: 'bought' } }),
    ]);
    return { wrote, answered, toured, bought };
  }

  /** Lượt xem trang nhà theo tuần: nhà agent đứng tên, hay nhà của cả công ty. */
  async viewsByWeek(scope: OwnLeadScope, from: Date): Promise<Map<string, number>> {
    const owner =
      'brokerageId' in scope
        ? Prisma.sql`home."brokerageId" = ${scope.brokerageId}`
        : Prisma.sql`home."agentId" = ${scope.assignedAgentId}`;
    const rows = await this.prisma.$queryRaw<{ week: string; count: number }[]>`
      SELECT to_char(date_trunc('week', seen."day"), 'YYYY-MM-DD') AS week, sum(seen."count")::int AS count
      FROM "ListingViewDay" seen JOIN "Listing" home ON home."id" = seen."listingId"
      WHERE ${owner} AND home."deletedAt" IS NULL AND seen."day" >= ${from}::date
      GROUP BY 1
    `;
    return new Map(rows.map(({ week, count }) => [week, count]));
  }

  /** Số khách đóng từ `from` theo kết quả, nhiều trước. */
  async results(scope: OwnLeadScope, from: Date) {
    const groups = await this.prisma.lead.groupBy({
      by: ['outcome'],
      where: { ...scope, status: 'closed', closedAt: { gte: from } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
    });
    return groups.map(({ outcome, _count }) => ({ outcome, count: _count.id }));
  }

  /** Khách chưa đóng của từng người. */
  async openByAgent(brokerageId: string) {
    const groups = await this.prisma.lead.groupBy({
      by: ['assignedAgentId', 'status'],
      where: { brokerageId, status: { not: 'closed' } },
      _count: true,
    });
    const ids = [...new Set(groups.map(({ assignedAgentId }) => assignedAgentId))];
    const people = await this.prisma.user.findMany({
      where: { id: { in: ids.filter((id) => id !== null) } },
      select: { id: true, displayName: true },
    });
    const nameOf = new Map(people.map(({ id, displayName }) => [id, displayName]));
    const countOf = (id: string | null, status: 'new' | 'contacted') =>
      groups.find((group) => group.assignedAgentId === id && group.status === status)?._count ?? 0;
    return ids.map((id) => ({
      person: id === null ? null : { id, name: nameOf.get(id) ?? '' },
      waiting: countOf(id, 'new'),
      contacted: countOf(id, 'contacted'),
    }));
  }

  /**
   * Chuyển cả cuộc trò chuyện chứa tin này, để khách không phải nói chuyện với hai người. Chỉ trong công
   * ty `brokerageId`. `null` khi công ty không có lead này.
   */
  async assign(id: string, brokerageId: string, agentId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, brokerageId },
      select: {
        threadId: true,
        tourDate: true,
        assignee: { select: { id: true, displayName: true } },
        listing: { select: { addressLine: true, city: true, state: true } },
      },
    });
    if (!lead) return null;
    const { threadId } = lead;
    await this.prisma.$transaction(async (tx) => {
      await tx.lead.updateMany({
        where: { brokerageId, ...(threadId ? { threadId } : { id }) },
        data: { assignedAgentId: agentId },
      });
      if (threadId) await mergeThread(tx, threadId);
    });
    return lead;
  }

  /** `null` khi không có lead này trong phạm vi được xem. */
  async update(id: string, scope: LeadScope, { remindOn, ...data }: UpdateLeadInput) {
    // Có kết quả nghĩa là đã xong với khách này.
    if (data.outcome) data.status = 'closed';
    if (data.status && data.status !== 'closed') data.outcome = null;
    const isReply = data.status !== undefined && data.status !== 'new';
    const [, , [row]] = await this.prisma.$transaction([
      // Chạy trước khi đổi trạng thái: chỉ tin còn `new` mới là trả lời lần đầu.
      this.prisma.lead.updateMany({
        where: { id: isReply ? id : '', ...scope, status: 'new', firstRepliedAt: null },
        data: { firstRepliedAt: new Date() },
      }),
      // Đóng lần nữa khi đã đóng thì giữ lúc đóng đầu tiên.
      this.prisma.lead.updateMany({
        where: {
          id: data.status ? id : '',
          ...scope,
          ...(data.status === 'closed' ? { status: { not: 'closed' } } : {}),
        },
        data: { closedAt: data.status === 'closed' ? new Date() : null },
      }),
      this.prisma.lead.updateManyAndReturn({
        where: { id, ...scope },
        data: { ...data, remindOn: remindOn && new Date(remindOn) },
        select: { status: true, outcome: true, note: true, remindOn: true },
      }),
      // Đã gọi điện hay đã xong với khách thì không còn gì chờ đọc, dù không trả lời trên web.
      this.prisma.clientThread.updateMany({
        where: { leads: { some: { AND: [{ id: isReply ? id : '' }, scope] } } },
        data: { hasNews: false },
      }),
    ]);
    return row ? { ...row, remindOn: dayOf(row.remindOn) } : null;
  }
}
