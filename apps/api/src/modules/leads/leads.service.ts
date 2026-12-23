import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type CreateLeadInput,
  type InboxQuery,
  type UpdateFollowUpInput,
} from '@homes/shared';
import { newestPage, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { TurnstileService } from '../../infrastructure/turnstile/turnstile.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { SellerRequestsService } from '../seller-requests/seller-requests.service';
import { LeadsRepository, type LeadScope } from './leads.repository';

type ListingOwner = NonNullable<Awaited<ReturnType<LeadsRepository['findListingOwner']>>>;

const scopeOf = (user: CurrentUserData): LeadScope =>
  user.role === 'BROKER_ADMIN' && user.brokerageId
    ? { brokerageId: user.brokerageId }
    : { assignedAgentId: user.id };

const leadNotFound = () =>
  new AppError(ERROR_CODES.LEAD_NOT_FOUND, 'Lead not found', HttpStatus.NOT_FOUND);

@Injectable()
export class LeadsService {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
    private readonly brokerages: BrokeragesService,
    private readonly sellerRequests: SellerRequestsService,
  ) {}

  async create(input: CreateLeadInput, ip: string) {
    await this.turnstile.assertHuman(input.turnstileToken, ip);
    const owner = await this.leads.findListingOwner(input.listingId);
    if (!owner) {
      throw new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
    }
    const { turnstileToken: _token, contactConsent, consentText, tourDate, ...fields } = input;
    const lead = await this.leads.create({
      ...fields,
      phone: fields.phone ?? null,
      tourDate: tourDate ? new Date(tourDate) : null,
      brokerageId: owner.brokerageId,
      assignedAgentId: owner.agentId,
      contactConsent,
      // Bằng chứng TCPA: nguyên văn câu đồng ý, thời điểm và IP do server ghi.
      ...(contactConsent
        ? { consentText: consentText ?? null, consentAt: new Date(), consentIp: ip }
        : {}),
    });
    await this.notify(owner, tourDate !== undefined);
    return ok(lead);
  }

  async list({ cursor, limit, status }: InboxQuery, user: CurrentUserData, ip: string) {
    const rows = await this.leads.list(scopeOf(user), status, limit + 1, cursor);
    const page = newestPage(rows, limit);
    // Xem danh sách lead là thao tác nhạy cảm nên ghi nhật ký.
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.list',
      entity: 'lead',
      ip,
      meta: { count: page.data.length },
    });
    return {
      ...page,
      data: page.data.map(({ listing: { deletedAt, ...listing }, assignee, ...lead }) => ({
        ...lead,
        agent: assignee && { id: assignee.id, name: assignee.displayName },
        createdAt: lead.createdAt.toISOString(),
        tourDate: lead.tourDate?.toISOString().slice(0, 10) ?? null,
        listing: { ...listing, isRemoved: deletedAt !== null },
      })),
    };
  }

  async counts(user: CurrentUserData) {
    const [leads, sellerRequests] = await Promise.all([
      this.leads.countNew(scopeOf(user)),
      this.sellerRequests.countNew(user),
    ]);
    return ok({ leads, sellerRequests });
  }

  async update(id: string, input: UpdateFollowUpInput, user: CurrentUserData, ip: string) {
    const updated = await this.leads.update(id, scopeOf(user), input);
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

  /** Agent phụ trách; nhà không có agent đang hoạt động thì các quản lý của công ty. */
  private notify(owner: ListingOwner, wantsTour: boolean): Promise<void> {
    const { agent, brokerageId, addressLine, city, state } = owner;
    return this.brokerages.notifyStaff(
      async () => {
        if (agent && !agent.deletedAt && !agent.lockedAt) return [agent.email];
        return brokerageId ? this.brokerages.managerEmails(brokerageId) : [];
      },
      { kind: 'buyer', address: `${addressLine}, ${city}, ${state}`, wantsTour },
    );
  }
}
