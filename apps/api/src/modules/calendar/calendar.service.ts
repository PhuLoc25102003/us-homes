import { HttpStatus, Injectable } from '@nestjs/common';
import {
  CALENDAR_DAY_PREVIEW,
  ERROR_CODES,
  MAX_CALENDAR_ITEMS,
  timeZoneSchema,
  type CalendarDay,
  type CalendarDaysQuery,
  type CalendarItem,
  type CalendarQuery,
  type CreateCalendarNoteInput,
  type TourPart,
} from '@homes/shared';
import { clockAt } from '../../common/base/local-time';
import { ok } from '../../common/base/pagination';
import { DAY_MS, dayOf } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { coveredBy, workScopeOf } from '../leads/lead-access';
import { scopeOf as requestScopeOf } from '../seller-requests/seller-requests.service';
import { CalendarRepository, type CalendarScope, type DayRange } from './calendar.repository';

const EMPTY = {
  address: null,
  part: null,
  startsAt: null,
  endsAt: null,
  timeZone: null,
  time: null,
  reply: null,
  agentName: null,
  leadId: null,
  listingId: null,
} satisfies Partial<CalendarItem>;

const addressOf = ({ addressLine, city }: { addressLine: string; city: string }) =>
  `${addressLine}, ${city}`;

/** Buổi chưa chốt giờ đứng cuối buổi đó. Việc cả ngày đứng đầu. */
const PART_END: Record<TourPart, string> = {
  morning: '11:59',
  afternoon: '16:59',
  evening: '23:59',
};
const orderOf = ({ time, part, startsAt, timeZone }: CalendarItem) =>
  time ??
  (startsAt && timeZone ? clockAt(new Date(startsAt), timeZone).time : part ? PART_END[part] : '');

const byTime = (a: CalendarItem, b: CalendarItem) => orderOf(a).localeCompare(orderOf(b));

interface DayItem {
  day: string;
  item: CalendarItem;
}

/** Lịch tháng đọc tối đa chừng này dòng mỗi loại. Quá số đó thì ô chỉ còn số việc, đếm riêng nên vẫn đúng. */
const MONTH_TAKE = 500;

/** Gom việc trong ngày từ khách, chủ nhà, nhà đang bán, ngày nghỉ và ghi chú riêng. */
@Injectable()
export class CalendarService {
  constructor(
    private readonly calendar: CalendarRepository,
    private readonly audit: AuditService,
  ) {}

  /** Quản lý thấy cả công ty, agent thấy việc của mình và của người mình đang trực thay. */
  private scopeOf(user: CurrentUserData, agentId?: string): CalendarScope {
    const { id: userId, brokerageId, role } = user;
    const isManager = role === 'BROKER_ADMIN' && brokerageId !== null;
    const own = isManager
      ? { brokerageId }
      : {
          OR: [
            { agentId: userId },
            ...(brokerageId ? [{ brokerageId, agent: coveredBy(userId, brokerageId) }] : []),
          ],
        };
    return {
      userId,
      agentId,
      leads: workScopeOf(user),
      requests: requestScopeOf(user),
      listings: agentId ? { AND: [own, { agentId }] } : own,
      people: {
        AND: [isManager ? { brokerageId } : { id: userId }, agentId ? { id: agentId } : {}],
      },
    };
  }

  /** Mọi việc trong khoảng này, gom theo loại, kèm ngày của từng việc. Mỗi loại đọc tối đa `take` dòng. */
  private async groupsIn(
    user: CurrentUserData,
    scope: CalendarScope,
    range: DayRange,
    take: number,
  ): Promise<DayItem[][]> {
    const [visits, callBacks, sellerCallBacks, openHouses, timeOff, notes] = await Promise.all([
      this.calendar.visits(scope, range, take),
      this.calendar.callBacks(scope, range, take),
      this.calendar.sellerCallBacks(scope, range, take),
      this.calendar.openHouses(scope, range),
      this.calendar.timeOff(scope, range, take),
      this.calendar.notes(scope, range, take),
    ]);
    const { from, to, today } = range;
    /** Cuộc gọi lại quá hạn dồn về hôm nay. */
    const dueOn = (day: Date | null) => dayOf(day && day > today ? day : today)!;
    const groups: DayItem[][] = [
      timeOff.flatMap(({ id, displayName, awayFrom, awayUntil }) => {
        // `awayFrom` trống là đang nghỉ, không rõ bắt đầu từ ngày nào.
        const start = Math.max(+from, +(awayFrom ?? today));
        const days = Math.floor((Math.min(+to, +awayUntil!) - start) / DAY_MS) + 1;
        return Array.from({ length: Math.max(0, days) }, (_, index) => ({
          day: dayOf(new Date(start + index * DAY_MS))!,
          item: { ...EMPTY, kind: 'timeOff' as const, id, title: displayName },
        }));
      }),
      callBacks.map(({ id, name, remindOn, assignee, listing }) => ({
        day: dueOn(remindOn),
        item: {
          ...EMPTY,
          kind: 'callBack',
          id,
          title: name,
          address: addressOf(listing),
          agentName: assignee?.displayName ?? null,
          leadId: id,
        },
      })),
      sellerCallBacks.map(({ id, address, remindOn, assignee }) => ({
        day: dueOn(remindOn),
        item: {
          ...EMPTY,
          kind: 'sellerCallBack',
          id,
          title: address,
          agentName: assignee?.displayName ?? null,
        },
      })),
      visits.map(({ id, name, assignee, listing, ...visit }) => ({
        day: dayOf(visit.tourDate)!,
        item: {
          ...EMPTY,
          kind: 'visit',
          id,
          title: name,
          address: addressOf(listing),
          agentName: assignee?.displayName ?? null,
          leadId: id,
          ...(visit.tourStartsAt
            ? {
                startsAt: visit.tourStartsAt.toISOString(),
                timeZone: timeZoneSchema.parse(visit.tourTimeZone),
                reply: visit.tourReply,
              }
            : { part: visit.tourPart }),
        },
      })),
      openHouses.map(({ id, startsAt, endsAt, timeZone, listing }) => ({
        day: clockAt(startsAt, timeZone).day,
        item: {
          ...EMPTY,
          kind: 'openHouse',
          id,
          title: addressOf(listing),
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
          timeZone: timeZoneSchema.parse(timeZone),
          agentName: listing.agent?.displayName ?? null,
          // Người trực thay không sửa được nhà của đồng nghiệp.
          listingId:
            user.role === 'BROKER_ADMIN' || listing.agentId === user.id ? listing.id : null,
        },
      })),
      notes.map(({ id, day, time, text }) => ({
        day: dayOf(day)!,
        item: { ...EMPTY, kind: 'note', id, title: text, time },
      })),
    ];
    const [first, last] = [dayOf(from)!, dayOf(to)!];
    return groups.map((group) => group.filter(({ day }) => day >= first && day <= last));
  }

  /** Có tên khách, nên ghi lại như khi mở hộp thư. */
  private async recordClients(groups: DayItem[][], user: CurrentUserData, ip: string) {
    const count = groups.flat().filter(({ item }) => item.leadId).length;
    if (count === 0) return;
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.list',
      entity: 'lead',
      ip,
      meta: { count },
    });
  }

  async days({ from, to, today, agentId }: CalendarDaysQuery, user: CurrentUserData, ip: string) {
    const range = { from: new Date(from), to: new Date(to), today: new Date(today) };
    const scope = this.scopeOf(user, agentId);
    const [counted, groups] = await Promise.all([
      this.calendar.countDays(scope, range),
      this.groupsIn(user, scope, range, MONTH_TAKE),
    ]);
    const days = new Map<string, CalendarDay>();
    const dayAt = (day: string) => {
      const found = days.get(day) ?? { day, count: 0, items: [] };
      days.set(day, found);
      return found;
    };
    for (const { day, count } of [...counted.visits, ...counted.notes]) {
      dayAt(dayOf(day)!).count += count;
    }
    for (const { day, count } of counted.callBacks) {
      const due = dayOf(day)!;
      dayAt(due < today ? today : due).count += count;
    }
    for (const { day, item } of groups.flat()) {
      const found = dayAt(day);
      found.items.push(item);
      if (item.kind === 'openHouse' || item.kind === 'timeOff') found.count += 1;
    }
    await this.recordClients(groups, user, ip);
    return ok(
      [...days.values()]
        .sort((a, b) => a.day.localeCompare(b.day))
        .map(({ items, ...rest }) => ({
          ...rest,
          items: items
            .sort(
              (a, b) => Number(a.kind === 'timeOff') - Number(b.kind === 'timeOff') || byTime(a, b),
            )
            .slice(0, CALENDAR_DAY_PREVIEW),
        })),
    );
  }

  async day({ day, today, agentId }: CalendarQuery, user: CurrentUserData, ip: string) {
    const at = new Date(day);
    const groups = await this.groupsIn(
      user,
      this.scopeOf(user, agentId),
      { from: at, to: at, today: new Date(today) },
      MAX_CALENDAR_ITEMS + 1,
    );
    await this.recordClients(groups, user, ip);
    return ok({
      items: groups
        .flatMap((group) => group.slice(0, MAX_CALENDAR_ITEMS).map(({ item }) => item))
        .sort(byTime),
      isCut: groups.some((group) => group.length > MAX_CALENDAR_ITEMS),
    });
  }

  async addNote(input: CreateCalendarNoteInput, userId: string) {
    return ok(await this.calendar.addNote(userId, input));
  }

  async removeNote(id: string, userId: string): Promise<void> {
    if (!(await this.calendar.removeNote(id, userId))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Note not found', HttpStatus.NOT_FOUND);
    }
  }
}
