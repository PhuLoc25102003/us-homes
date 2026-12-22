import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import {
  ERROR_CODES,
  type CreateSellerRequestInput,
  type InboxQuery,
  type UpdateFollowUpInput,
} from '@homes/shared';
import { newestPage, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { TurnstileService } from '../../infrastructure/turnstile/turnstile.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { SellerRequestsRepository } from './seller-requests.repository';

@Injectable()
export class SellerRequestsService {
  private readonly logger = new Logger(SellerRequestsService.name);

  constructor(
    private readonly requests: SellerRequestsRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
  ) {}

  async create(input: CreateSellerRequestInput, ip: string) {
    await this.turnstile.assertHuman(input.turnstileToken, ip);
    const brokerage = await this.brokerages.findSite();
    if (!brokerage) {
      // Báo lỗi thay vì nhận rồi để đó: không công ty nào đọc được thì chủ nhà chờ vô ích.
      this.logger.error('Chưa xác định được công ty của trang, kiểm tra SITE_BROKERAGE_ID');
      throw new AppError(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Requests are not available right now',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    const { address, phone, consentText } = input;
    const created = await this.requests.create({
      brokerageId: brokerage.id,
      address,
      phone,
      consentText,
      consentAt: new Date(),
      consentIp: ip,
    });
    await this.notify(brokerage.id);
    return ok(created);
  }

  /** Mọi agent và quản lý của công ty nhận yêu cầu đều đọc được, vì yêu cầu chưa giao cho ai. */
  async list({ cursor, limit, status }: InboxQuery, user: CurrentUserData, ip: string) {
    const rows = user.brokerageId
      ? await this.requests.listByBrokerage(user.brokerageId, status, limit + 1, cursor)
      : [];
    const page = newestPage(rows, limit);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'seller-request.list',
      entity: 'seller-request',
      ip,
      meta: { count: page.data.length },
    });
    return {
      ...page,
      data: page.data.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })),
    };
  }

  async countNew(user: CurrentUserData): Promise<number> {
    return user.brokerageId ? this.requests.countNew(user.brokerageId) : 0;
  }

  async update(id: string, input: UpdateFollowUpInput, user: CurrentUserData, ip: string) {
    const updated = user.brokerageId
      ? await this.requests.update(id, user.brokerageId, input)
      : null;
    if (!updated) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Request not found', HttpStatus.NOT_FOUND);
    }
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'seller-request.update',
      entity: 'seller-request',
      entityId: id,
      ip,
      meta: { fields: Object.keys(input), status: updated.status },
    });
    return ok(updated);
  }

  /** Các quản lý chia việc; công ty không có quản lý thì báo mọi agent. */
  private notify(brokerageId: string): Promise<void> {
    return this.brokerages.notifyStaff(
      async () => {
        const managers = await this.brokerages.managerEmails(brokerageId);
        return managers.length > 0 ? managers : this.brokerages.agentEmails(brokerageId);
      },
      { kind: 'seller' },
    );
  }
}
