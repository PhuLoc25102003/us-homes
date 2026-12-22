import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, type CreateLeadInput, type CursorPagination } from '@homes/shared';
import { newestPage, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { TurnstileService } from '../../infrastructure/turnstile/turnstile.service';
import { LeadsRepository } from './leads.repository';

@Injectable()
export class LeadsService {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
  ) {}

  async create(input: CreateLeadInput, ip: string) {
    await this.turnstile.assertHuman(input.turnstileToken, ip);
    const owner = await this.leads.findListingOwner(input.listingId);
    if (!owner) {
      throw new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
    }
    const { turnstileToken: _token, contactConsent, consentText, ...fields } = input;
    const lead = await this.leads.create({
      ...fields,
      phone: fields.phone ?? null,
      brokerageId: owner.brokerageId,
      assignedAgentId: owner.agentId,
      contactConsent,
      // Bằng chứng TCPA: nguyên văn câu đồng ý, thời điểm và IP do server ghi.
      ...(contactConsent
        ? { consentText: consentText ?? null, consentAt: new Date(), consentIp: ip }
        : {}),
    });
    return ok(lead);
  }

  async list({ cursor, limit }: CursorPagination, user: CurrentUserData, ip: string) {
    const scope =
      user.role === 'BROKER_ADMIN' && user.brokerageId
        ? { brokerageId: user.brokerageId }
        : { agentId: user.id };
    const page = newestPage(await this.leads.list(scope, limit + 1, cursor), limit);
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
      data: page.data.map(({ listing: { deletedAt, ...listing }, ...lead }) => ({
        ...lead,
        createdAt: lead.createdAt.toISOString(),
        listing: { ...listing, isRemoved: deletedAt !== null },
      })),
    };
  }
}
