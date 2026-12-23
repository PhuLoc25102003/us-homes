import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { decodeCursor, handledBy, olderThan } from '../../common/base/pagination';
import { contains, phoneDigits, wordsOf } from '../../common/base/text-search';
import { TOUR_PARTS, tourPartSchema } from '@homes/shared';
import type { InboxQuery, TourQuery, UpdateFollowUpInput } from '@homes/shared';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const LEAD_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  message: true,
  tourDate: true,
  tourPart: true,
  status: true,
  note: true,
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

/** Agent chỉ thấy lead được giao; quản lý công ty thấy lead của cả công ty. */
export type LeadScope = { assignedAgentId: string } | { brokerageId: string };

/** Mọi từ phải có trong tên, email hay địa chỉ nhà, hoặc cả dòng là một phần số điện thoại. */
function matching(text = ''): Prisma.LeadWhereInput {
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

/** Đọc cursor của `tourCursor`: ngày, buổi trong ngày, rồi `id`. */
function laterTours(cursor?: string): Prisma.LeadWhereInput {
  const { d, p, id } = (cursor && decodeCursor(cursor)) || {};
  const day = new Date(typeof d === 'string' ? d : NaN);
  const part = tourPartSchema.safeParse(p).data;
  if (Number.isNaN(day.getTime()) || !part || typeof id !== 'string') return {};
  return {
    OR: [
      { tourDate: { gt: day } },
      { tourDate: day, tourPart: { in: TOUR_PARTS.slice(TOUR_PARTS.indexOf(part) + 1) } },
      { tourDate: day, tourPart: part, id: { gt: id } },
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
      select: {
        agentId: true,
        brokerageId: true,
        addressLine: true,
        city: true,
        state: true,
        agent: { select: { email: true, deletedAt: true, lockedAt: true } },
      },
    });
  }

  create(data: Prisma.LeadUncheckedCreateInput): Promise<{ id: string }> {
    return this.prisma.lead.create({ data, select: { id: true } });
  }

  list(scope: LeadScope, { status, agentId, cursor, limit, text }: InboxQuery & { text?: string }) {
    return this.prisma.lead.findMany({
      where: {
        AND: [scope, { status }, handledBy(agentId), matching(text), olderThan(cursor)],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: LEAD_SELECT,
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
      orderBy: [{ tourDate: 'asc' }, { tourPart: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: LEAD_SELECT,
    });
  }

  forExport(scope: LeadScope, take: number) {
    return this.prisma.lead.findMany({
      where: scope,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: { ...LEAD_SELECT, contactConsent: true },
    });
  }

  countNew(scope: LeadScope): Promise<number> {
    return this.prisma.lead.count({ where: { ...scope, status: 'new' } });
  }

  /** Chỉ trong công ty `brokerageId`. `null` khi công ty không có lead này. */
  async assign(id: string, brokerageId: string, agentId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { id, brokerageId },
      select: {
        tourDate: true,
        assignee: { select: { id: true, displayName: true } },
        listing: { select: { addressLine: true, city: true, state: true } },
      },
    });
    if (!lead) return null;
    await this.prisma.lead.updateMany({
      where: { id, brokerageId },
      data: { assignedAgentId: agentId },
    });
    return lead;
  }

  /** `null` khi không có lead này trong phạm vi được xem. */
  async update(id: string, scope: LeadScope, data: UpdateFollowUpInput) {
    const [row] = await this.prisma.lead.updateManyAndReturn({
      where: { id, ...scope },
      data,
      select: { status: true, note: true },
    });
    return row ?? null;
  }
}
