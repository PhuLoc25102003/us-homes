import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  MAX_CALENDAR_ITEMS,
  timeZoneSchema,
  type CalendarDaysQuery,
  type CalendarItem,
  type CalendarQuery,
  type CreateCalendarNoteInput,
  type TourPart,
} from '@homes/shared';
import { clockAt } from '../../common/base/local-time';
import { ok } from '../../common/base/pagination';
import { dayOf } from '../../common/base/weeks';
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

  async days({ from, to, today, agentId }: CalendarDaysQuery, user: CurrentUserData) {
    const range = { from: new Date(from), to: new Date(to), today: new Date(today) };
    const { visits, callBacks, notes, openHouses } = await this.calendar.countDays(
      this.scopeOf(user, agentId),
      range,
    );
    const counts = new Map<string, number>();
    const add = (day: string | null, count: number) => {
      if (day && day >= from && day <= to) counts.set(day, (counts.get(day) ?? 0) + count);
    };
    for (const { day, count } of [...visits, ...notes]) add(dayOf(day), count);
    for (const { day, count } of callBacks) {
      const due = dayOf(day);
      add(due && due < today ? today : due, count);
    }
    for (const { startsAt, timeZone } of openHouses) add(clockAt(startsAt, timeZone).day, 1);
    return ok([...counts].sort().map(([day, count]) => ({ day, count })));
  }

  async day({ day, today, agentId }: CalendarQuery, user: CurrentUserData, ip: string) {
    const scope = this.scopeOf(user, agentId);
    const at = new Date(day);
    const range: DayRange = { from: at, to: at, today: new Date(today) };
    const [visits, callBacks, sellerCallBacks, nearby, timeOff, notes] = await Promise.all([
      this.calendar.visits(scope, range),
      this.calendar.callBacks(scope, range),
      this.calendar.sellerCallBacks(scope, range),
      this.calendar.openHouses(scope, range),
      this.calendar.timeOff(scope, at),
      this.calendar.notes(user.id, at),
    ]);
    const openHouses = nearby.filter(
      ({ startsAt, timeZone }) => clockAt(startsAt, timeZone).day === day,
    );
    const groups: CalendarItem[][] = [
      timeOff.map(({ id, displayName }) => ({ ...EMPTY, kind: 'timeOff', id, title: displayName })),
      callBacks.map(({ id, name, assignee, listing }) => ({
        ...EMPTY,
        kind: 'callBack',
        id,
        title: name,
        address: addressOf(listing),
        agentName: assignee?.displayName ?? null,
        leadId: id,
      })),
      sellerCallBacks.map(({ id, address, assignee }) => ({
        ...EMPTY,
        kind: 'sellerCallBack',
        id,
        title: address,
        agentName: assignee?.displayName ?? null,
      })),
      visits.map(({ id, name, assignee, listing, ...visit }) => ({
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
      })),
      openHouses.map(({ id, startsAt, endsAt, timeZone, listing }) => ({
        ...EMPTY,
        kind: 'openHouse',
        id,
        title: addressOf(listing),
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        timeZone: timeZoneSchema.parse(timeZone),
        agentName: listing.agent?.displayName ?? null,
        // Người trực thay không sửa được nhà của đồng nghiệp.
        listingId: user.role === 'BROKER_ADMIN' || listing.agentId === user.id ? listing.id : null,
      })),
      notes.map(({ id, time, text }) => ({ ...EMPTY, kind: 'note', id, title: text, time })),
    ];
    const clients = callBacks.length + visits.length;
    // Có tên khách, nên ghi lại như khi mở hộp thư.
    if (clients > 0) {
      await this.audit.record({
        actorId: user.id,
        brokerageId: user.brokerageId,
        action: 'lead.list',
        entity: 'lead',
        ip,
        meta: { count: clients },
      });
    }
    return ok({
      items: groups
        .flatMap((group) => group.slice(0, MAX_CALENDAR_ITEMS))
        .sort((a, b) => orderOf(a).localeCompare(orderOf(b))),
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
