import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  LEAD_EXPORT_LIMIT,
  FUNNEL_DAYS,
  OVERVIEW_ROWS,
  OVERVIEW_WEEKS,
  REPLY_TIME_DAYS,
  RESULT_DAYS,
  UPCOMING_TOUR_DAYS,
  type AddClientInput,
  type LeadExportQuery,
  type CreateLeadInput,
  type LeadConversation,
  type LeadQuery,
  type InboxSearch,
  type Overview,
  type TourQuery,
  type UpdateLeadInput,
} from '@homes/shared';
import { cursorPage, newestPage, ok } from '../../common/base/pagination';
import { DAY_MS, dayOf, lastWeeks, usToday } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { TurnstileService } from '../../infrastructure/turnstile/turnstile.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { SellerRequestsService } from '../seller-requests/seller-requests.service';
import { tableFile } from '../../common/base/table-file';
import { toReply } from '../../common/base/replies';
import { leadsTable } from './leads-csv';
import { leadNotFound, scopeOf, workScopeOf } from './lead-access';
import { LeadsRepository, toTour } from './leads.repository';
import { ThreadsRepository } from './threads.repository';

type ListingOwner = NonNullable<Awaited<ReturnType<LeadsRepository['findListingOwner']>>>;

type LeadRow = Awaited<ReturnType<LeadsRepository['list']>>[number];

const toLead = (lead: LeadRow) => {
  const {
    listing: { deletedAt, ...listing },
    assignee,
    replies,
    _count,
    ...row
  } = lead;
  const { tourStartsAt, tourTimeZone, tourReply, tourReplyNote, ...fields } = row;
  return {
    ...fields,
    agent: assignee && { id: assignee.id, name: assignee.displayName },
    createdAt: fields.createdAt.toISOString(),
    tourDate: dayOf(fields.tourDate),
    tour: toTour({ tourStartsAt, tourTimeZone, tourReply, tourReplyNote }),
    remindOn: dayOf(fields.remindOn),
    replies: replies.map(toReply),
    replyCount: _count.replies,
    listing: { ...listing, isRemoved: deletedAt !== null },
  };
};

@Injectable()
export class LeadsService {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly threads: ThreadsRepository,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
    private readonly brokerages: BrokeragesService,
    private readonly sellerRequests: SellerRequestsService,
    private readonly live: LiveService,
  ) {}

  async create(input: CreateLeadInput, ip: string, senderId: string | null) {
    await this.turnstile.assertHuman(input.turnstileToken, ip);
    const owner = await this.leads.findListingOwner(input.listingId);
    if (!owner) {
      throw new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
    }
    const { turnstileToken: _token, contactConsent, consentText, ...fields } = input;
    const tourDate = input.tourDate ? new Date(input.tourDate) : null;
    const receiver = await this.brokerages.receiver(owner, tourDate);
    const lead = await this.leads.create({
      ...fields,
      senderId,
      phone: fields.phone ?? null,
      tourDate,
      brokerageId: owner.brokerageId,
      assignedAgentId: receiver.id,
      contactConsent,
      // Bằng chứng TCPA: nguyên văn câu đồng ý, thời điểm và IP do server ghi.
      ...(contactConsent
        ? { consentText: consentText ?? null, consentAt: new Date(), consentIp: ip }
        : {}),
    });
    this.announce(owner.brokerageId, receiver.id);
    await this.notify(receiver.findEmails, owner, tourDate !== null);
    return ok({ ...lead, agentName: receiver.publicName });
  }

  /**
   * Khách gọi điện hay tới văn phòng. Agent nhập thì khách là của agent đó, và đã nói chuyện rồi nên
   * không tính là tin chờ trả lời. Quản lý nhập thì giao như một tin mới.
   */
  async addClient({ listingId, ...fields }: AddClientInput, user: CurrentUserData, ip: string) {
    const listing = await this.leads.findStaffListing(listingId, user);
    if (!listing) {
      throw new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
    }
    const isMine = user.role === 'AGENT' || listing.agentId === user.id;
    const receiver = isMine ? null : await this.brokerages.receiver(listing);
    const lead = await this.leads.create({
      ...fields,
      listingId,
      status: isMine ? 'contacted' : 'new',
      brokerageId: listing.brokerageId,
      assignedAgentId: receiver ? receiver.id : user.id,
    });
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.create',
      entity: 'lead',
      entityId: lead.id,
      ip,
    });
    this.announce(listing.brokerageId, receiver ? receiver.id : user.id);
    if (receiver) await this.notify(receiver.findEmails, listing, false);
    return ok({ ...lead, agentName: receiver?.publicName ?? null });
  }

  /** Đầu trang hồ sơ khách. */
  async client(id: string, user: CurrentUserData, ip: string) {
    const client = await this.leads.findClient(id, workScopeOf(user));
    if (!client) throw leadNotFound();
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.view',
      entity: 'lead',
      entityId: id,
      ip,
    });
    const { deletedAt, ...listing } = client.listing;
    return ok({ ...client, listing: { ...listing, isRemoved: deletedAt !== null } });
  }

  /**
   * Cập nhật tin mà người xem đang mở sẵn, khi có tín hiệu trực tiếp. Lần mở đã được ghi nhật ký, nên
   * ở đây không ghi thêm.
   */
  async conversation(id: string, user: CurrentUserData) {
    const lead = await this.leads.find(id, workScopeOf(user));
    if (!lead) throw leadNotFound();
    const { status, tourDate, tourPart, tour, replies, replyCount } = toLead(lead);
    return ok<LeadConversation>({ status, tourDate, tourPart, tour, replies, replyCount });
  }

  async list(
    { sameClientAs, ...query }: LeadQuery & Partial<InboxSearch>,
    user: CurrentUserData,
    ip: string,
  ) {
    const scope = workScopeOf(user);
    const client = sameClientAs ? await this.leads.findClient(sameClientAs, scope) : undefined;
    if (client === null) throw leadNotFound();
    const rows = await this.leads.list(scope, query, client);
    const page = newestPage(rows, query.limit);
    await this.recordView(page.data.length, user, ip);
    return { ...page, data: page.data.map(toLead) };
  }

  async tours(query: TourQuery, user: CurrentUserData, ip: string) {
    const rows = await this.leads.tours(workScopeOf(user), usToday(), query);
    const page = cursorPage(rows, query.limit, ({ id, tourDate, tourPart, tourStartsAt }) => ({
      d: tourDate?.toISOString() ?? '',
      p: tourPart ?? '',
      s: tourStartsAt?.toISOString() ?? '',
      id,
    }));
    await this.recordView(page.data.length, user, ip);
    return { ...page, data: page.data.map(toLead) };
  }

  async exportFile({ locale, format }: LeadExportQuery, user: CurrentUserData, ip: string) {
    const rows = await this.leads.forExport(scopeOf(user), LEAD_EXPORT_LIMIT);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.export',
      entity: 'lead',
      ip,
      meta: { count: rows.length },
    });
    return tableFile('clients', format, leadsTable(rows, locale));
  }

  /** Xem danh sách lead là thao tác nhạy cảm nên ghi nhật ký. */
  private recordView(count: number, user: CurrentUserData, ip: string) {
    return this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.list',
      entity: 'lead',
      ip,
      meta: { count },
    });
  }

  async counts(user: CurrentUserData) {
    const scope = workScopeOf(user);
    const [leads, sellerRequests, unreadLeads, unreadSellerRequests, dueLeads, dueSellerRequests] =
      await Promise.all([
        this.leads.countNew(scope),
        this.sellerRequests.countNew(user),
        this.threads.countUnread(scope, user.id),
        this.sellerRequests.countUnread(user),
        this.leads.countDue(scope),
        this.sellerRequests.countDue(user),
      ]);
    return ok({
      leads,
      sellerRequests,
      unreadLeads,
      unreadSellerRequests,
      dueLeads,
      dueSellerRequests,
    });
  }

  async overview(user: CurrentUserData) {
    const scope = scopeOf(user);
    const starts = lastWeeks(OVERVIEW_WEEKS);
    const from = new Date(starts[0]!);
    const today = usToday();
    const [upcomingTours, medianReplyMinutes, results, funnel, buyers, sellers, views, agents] =
      await Promise.all([
        this.leads.countTours(
          workScopeOf(user),
          today,
          new Date(today.getTime() + UPCOMING_TOUR_DAYS * DAY_MS),
        ),
        this.leads.medianReplyMinutes(scope, new Date(Date.now() - REPLY_TIME_DAYS * DAY_MS)),
        this.leads.results(scope, new Date(Date.now() - RESULT_DAYS * DAY_MS)),
        this.leads.funnel(scope, new Date(Date.now() - FUNNEL_DAYS * DAY_MS)),
        this.leads.countByWeek(scope, from),
        this.sellerRequests.countByWeek(user, from),
        this.leads.viewsByWeek(scope, from),
        this.workload(user),
      ]);
    return ok({
      upcomingTours,
      medianReplyMinutes,
      results,
      funnel,
      weeks: starts.map((start) => ({
        start,
        buyers: buyers.get(start) ?? 0,
        sellers: sellers.get(start) ?? 0,
        views: views.get(start) ?? 0,
      })),
      agents,
    } satisfies Overview);
  }

  /**
   * Tính cả người chưa có khách, và người đã nghỉ mà còn khách. Khách chưa có ai phụ trách luôn đứng
   * đầu, để không bị cắt mất.
   */
  private async workload(user: CurrentUserData): Promise<Overview['agents']> {
    if (user.role !== 'BROKER_ADMIN' || !user.brokerageId) return null;
    const [{ data: staff }, open] = await Promise.all([
      this.brokerages.assignees(user),
      this.leads.openByAgent(user.brokerageId),
    ]);
    const idle = staff.filter(({ id }) => !open.some(({ person }) => person?.id === id));
    const everyone = [
      ...open,
      ...idle.map(({ id, name }) => ({ person: { id, name }, waiting: 0, contacted: 0 })),
    ].sort(
      (a, b) =>
        Number(b.person === null) - Number(a.person === null) ||
        b.waiting - a.waiting ||
        b.contacted - a.contacted,
    );
    return { count: everyone.length, top: everyone.slice(0, OVERVIEW_ROWS) };
  }

  async update(id: string, input: UpdateLeadInput, user: CurrentUserData, ip: string) {
    const updated = await this.leads.update(id, workScopeOf(user), input);
    if (!updated) throw leadNotFound();
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.update',
      entity: 'lead',
      entityId: id,
      ip,
      meta: { fields: Object.keys(input), status: updated.status },
    });
    return ok(updated);
  }

  /** Chuyển khách cho người khác trong công ty, và báo cho người nhận. */
  async assign(id: string, agentId: string, user: CurrentUserData, ip: string): Promise<void> {
    const person = await this.brokerages.assignee(agentId, user);
    const lead = await this.leads.assign(id, person.brokerageId, person.id);
    if (!lead) throw leadNotFound();
    const { assignee, listing, tourDate } = lead;
    if (assignee?.id === person.id) return;
    this.announce(person.brokerageId, person.id);
    await this.audit.record({
      actorId: user.id,
      brokerageId: person.brokerageId,
      action: 'lead.assign',
      entity: 'lead',
      entityId: id,
      ip,
      meta: { changes: [{ field: 'agent', from: assignee?.displayName ?? null, to: person.name }] },
    });
    if (person.id === user.id) return;
    await this.brokerages.notifyStaff(() => Promise.resolve([person.email]), {
      kind: 'buyer',
      address: `${listing.addressLine}, ${listing.city}, ${listing.state}`,
      wantsTour: tourDate !== null,
    });
  }

  /** Hộp thư và chuông đang mở của công ty tự tải lại. */
  private announce(brokerageId: string | null, agentId: string | null): void {
    this.live.changed({ brokerageId, userIds: agentId ? [agentId] : [] });
  }

  private notify(
    findEmails: () => Promise<string[]>,
    { addressLine, city, state }: ListingOwner,
    wantsTour: boolean,
  ): Promise<void> {
    return this.brokerages.notifyStaff(findEmails, {
      kind: 'buyer',
      address: `${addressLine}, ${city}, ${state}`,
      wantsTour,
    });
  }
}
