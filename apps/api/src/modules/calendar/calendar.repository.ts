import { Injectable } from '@nestjs/common';
import { MAX_CALENDAR_ITEMS, type CreateCalendarNoteInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { dueBy, handledBy } from '../../common/base/pagination';
import { awayOn, DAY_MS } from '../../common/base/weeks';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { LeadScope } from '../leads/leads.repository';
import { scopeWhere, type RequestScope } from '../seller-requests/seller-requests.repository';

/** Việc của ai, và người quản lý đang lọc. */
export interface CalendarScope {
  userId: string;
  leads: LeadScope;
  requests: RequestScope | null;
  listings: Prisma.ListingWhereInput;
  people: Prisma.UserWhereInput;
  agentId: string | undefined;
}

/** Hai đầu đều tính. */
export interface DayRange {
  from: Date;
  to: Date;
  /** Hôm nay ở chỗ người xem. */
  today: Date;
}

const HOME = { select: { addressLine: true, city: true } } as const;
const NAME = { select: { displayName: true } } as const;
/** Lấy dư một dòng để biết còn nữa. */
const take = MAX_CALENDAR_ITEMS + 1;

/** Buổi hẹn từ hôm nay mà đã đóng là đã huỷ. Buổi đã qua thì giữ lại để xem. */
const visitsIn = ({ leads, agentId }: CalendarScope, { from, to, today }: DayRange) =>
  ({
    AND: [
      leads,
      handledBy(agentId),
      { tourDate: { gte: from, lte: to } },
      { OR: [{ tourDate: { lt: today } }, { status: { not: 'closed' } }] },
    ],
  }) satisfies Prisma.LeadWhereInput;

/** Cuộc gọi lại quá hạn tính vào hôm nay, nên ngày đã qua không có dòng nào. */
const callBacksIn = ({ from, to, today }: DayRange) =>
  to < today
    ? null
    : from <= today
      ? dueBy(to)
      : { ...dueBy(to), remindOn: { gte: from, lte: to } };

/** Một buổi mở cửa thuộc ngày nào còn tuỳ múi giờ của căn nhà, nên lấy rộng thêm một ngày mỗi đầu. */
const openHousesIn = ({ listings }: CalendarScope, { from, to }: DayRange) =>
  ({
    listing: { AND: [listings, { deletedAt: null }] },
    startsAt: { gte: new Date(+from - DAY_MS), lt: new Date(+to + 2 * DAY_MS) },
  }) satisfies Prisma.OpenHouseWhereInput;

@Injectable()
export class CalendarRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  visits(scope: CalendarScope, range: DayRange) {
    return this.prisma.lead.findMany({
      where: visitsIn(scope, range),
      orderBy: [{ tourPart: 'asc' }, { tourStartsAt: 'asc' }, { id: 'asc' }],
      take,
      select: {
        id: true,
        name: true,
        tourPart: true,
        tourStartsAt: true,
        tourTimeZone: true,
        tourReply: true,
        assignee: NAME,
        listing: HOME,
      },
    });
  }

  callBacks({ leads, agentId }: CalendarScope, range: DayRange) {
    const due = callBacksIn(range);
    if (!due) return [];
    return this.prisma.lead.findMany({
      where: { AND: [leads, handledBy(agentId), due] },
      orderBy: [{ remindOn: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, name: true, assignee: NAME, listing: HOME },
    });
  }

  sellerCallBacks({ requests, agentId }: CalendarScope, range: DayRange) {
    const due = callBacksIn(range);
    if (!due || !requests) return [];
    return this.prisma.sellerRequest.findMany({
      where: { AND: [scopeWhere(requests), handledBy(agentId), due] },
      orderBy: [{ remindOn: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, address: true, assignee: NAME },
    });
  }

  openHouses(scope: CalendarScope, range: DayRange) {
    return this.prisma.openHouse.findMany({
      where: openHousesIn(scope, range),
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        timeZone: true,
        listing: {
          select: { id: true, addressLine: true, city: true, agentId: true, agent: NAME },
        },
      },
    });
  }

  timeOff({ people }: CalendarScope, day: Date) {
    return this.prisma.user.findMany({
      where: { AND: [people, { deletedAt: null }, awayOn(day)] },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, displayName: true },
    });
  }

  notes(userId: string, day: Date) {
    return this.prisma.calendarNote.findMany({
      where: { userId, day },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, time: true, text: true },
    });
  }

  /** Số việc theo từng cột ngày, chưa gộp. */
  async countDays(scope: CalendarScope, range: DayRange) {
    const { from, to } = range;
    const due = callBacksIn(range);
    const [visits, callBacks, sellerCallBacks, notes, openHouses] = await Promise.all([
      this.prisma.lead.groupBy({
        by: ['tourDate'],
        where: visitsIn(scope, range),
        _count: true,
      }),
      due
        ? this.prisma.lead.groupBy({
            by: ['remindOn'],
            where: { AND: [scope.leads, handledBy(scope.agentId), due] },
            _count: true,
          })
        : [],
      due && scope.requests
        ? this.prisma.sellerRequest.groupBy({
            by: ['remindOn'],
            where: { AND: [scopeWhere(scope.requests), handledBy(scope.agentId), due] },
            _count: true,
          })
        : [],
      this.prisma.calendarNote.groupBy({
        by: ['day'],
        where: { userId: scope.userId, day: { gte: from, lte: to } },
        _count: true,
      }),
      this.prisma.openHouse.findMany({
        where: openHousesIn(scope, range),
        select: { startsAt: true, timeZone: true },
      }),
    ]);
    return {
      visits: visits.map(({ tourDate, _count }) => ({ day: tourDate, count: _count })),
      callBacks: [...callBacks, ...sellerCallBacks].map(({ remindOn, _count }) => ({
        day: remindOn,
        count: _count,
      })),
      notes: notes.map(({ day, _count }) => ({ day, count: _count })),
      openHouses,
    };
  }

  addNote(userId: string, { day, time, text }: CreateCalendarNoteInput): Promise<{ id: string }> {
    return this.prisma.calendarNote.create({
      data: { userId, day: new Date(day), time, text },
      select: { id: true },
    });
  }

  /** Trả `false` khi người này không có ghi chú đó. */
  async removeNote(id: string, userId: string): Promise<boolean> {
    const { count } = await this.prisma.calendarNote.deleteMany({ where: { id, userId } });
    return count > 0;
  }
}
