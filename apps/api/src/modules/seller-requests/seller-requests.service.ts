import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import {
  ERROR_CODES,
  type CreateSellerRequestInput,
  type InboxQuery,
  type InboxSearch,
  type MySale,
  type UpdateFollowUpInput,
} from '@homes/shared';
import { newestPage, ok } from '../../common/base/pagination';
import { toReply } from '../../common/base/replies';
import { dayOf } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { TurnstileService } from '../../infrastructure/turnstile/turnstile.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import {
  type RequestScope,
  type ReadRow,
  type SaleRow,
  SellerRequestsRepository,
} from './seller-requests.repository';

export const requestNotFound = () =>
  new AppError(ERROR_CODES.NOT_FOUND, 'Request not found', HttpStatus.NOT_FOUND);

export const scopeOf = ({ id, role, brokerageId }: CurrentUserData): RequestScope | null =>
  brokerageId ? { brokerageId, agentId: role === 'BROKER_ADMIN' ? null : id } : null;

type SaleHomeRow = SaleRow['listing'];
/** Nhà đã gỡ thì coi như chưa đăng. */
export function toSaleHome(row: SaleHomeRow): MySale['home'] {
  if (!row || row.deletedAt) return null;
  const { deletedAt: _deletedAt, ...home } = row;
  return home;
}

export const toSale = ({ listing, replies, _count }: SaleRow) => ({
  home: toSaleHome(listing),
  replies: replies.map(toReply),
  replyCount: _count.replies,
});

export const isUnread = ({ hasNews, reads, status }: ReadRow) =>
  reads.length === 0 && (hasNews || status === 'new');

@Injectable()
export class SellerRequestsService {
  private readonly logger = new Logger(SellerRequestsService.name);

  constructor(
    private readonly requests: SellerRequestsRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
    private readonly live: LiveService,
  ) {}

  async create(input: CreateSellerRequestInput, ip: string, senderId: string | null) {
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
    const { address, phone, consentText, locale } = input;
    const next = await this.brokerages.nextAgent(brokerage.id);
    const created = await this.requests.create({
      brokerageId: brokerage.id,
      assignedAgentId: next?.id,
      address,
      phone,
      consentText,
      consentAt: new Date(),
      consentIp: ip,
      senderId,
      locale,
    });
    this.live.changed({ brokerageId: brokerage.id, userIds: senderId ? [senderId] : [] });
    await this.notify(brokerage.id, next?.email);
    return ok({ ...created, isTracked: senderId !== null });
  }

  async list(query: InboxQuery | InboxSearch, user: CurrentUserData, ip: string) {
    const scope = scopeOf(user);
    const rows = scope ? await this.requests.list(scope, user.id, query) : [];
    const page = newestPage(rows, query.limit);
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
      data: page.data.map(
        ({ assignee, senderId, listing, replies, _count, hasNews, reads, ...row }) => ({
          ...row,
          isUnread: isUnread({ hasNews, reads, status: row.status }),
          ...toSale({ listing, replies, _count }),
          hasAccount: senderId !== null,
          remindOn: dayOf(row.remindOn),
          createdAt: row.createdAt.toISOString(),
          agent: assignee && { id: assignee.id, name: assignee.displayName },
        }),
      ),
    };
  }

  async countNew(user: CurrentUserData): Promise<number> {
    const scope = scopeOf(user);
    return scope ? this.requests.countNew(scope) : 0;
  }

  async countUnread(user: CurrentUserData): Promise<number> {
    const scope = scopeOf(user);
    return scope ? this.requests.countUnread(scope, user.id) : 0;
  }

  /** Người gọi đang nhìn yêu cầu này. Việc xem đã ghi nhật ký lúc mở danh sách. */
  async markRead(id: string, user: CurrentUserData): Promise<void> {
    const scope = scopeOf(user);
    if (!scope || !(await this.requests.markRead(id, scope, user.id))) throw requestNotFound();
  }

  async countDue(user: CurrentUserData): Promise<number> {
    const scope = scopeOf(user);
    return scope ? this.requests.countDue(scope) : 0;
  }

  async countByWeek(user: CurrentUserData, from: Date): Promise<Map<string, number>> {
    const scope = scopeOf(user);
    return scope ? this.requests.countByWeek(scope, from) : new Map();
  }

  async update(id: string, input: UpdateFollowUpInput, user: CurrentUserData, ip: string) {
    const scope = scopeOf(user);
    const updated = scope && (await this.requests.update(id, scope, input));
    if (!updated) throw requestNotFound();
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

  /** Quản lý giao cho ai cũng được, agent chỉ nhận về mình hoặc trả lại. `null` là chưa ai nhận. */
  async assign(id: string, agentId: string | null, user: CurrentUserData, ip: string) {
    if (user.role === 'AGENT' && agentId !== null && agentId !== user.id) throw forbiddenError();
    const scope = scopeOf(user);
    const person = agentId === null ? null : await this.brokerages.assignee(agentId, user);
    const before = scope && (await this.requests.assign(id, scope, agentId));
    if (!before) throw requestNotFound();
    if ((before.assignee?.id ?? null) === agentId) return;
    this.live.changed({
      brokerageId: person?.brokerageId ?? user.brokerageId,
      // Chủ nhà đang mở trang thì thấy ngay ai phụ trách.
      userIds: [agentId, before.senderId].filter((userId) => userId !== null),
    });
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'seller-request.assign',
      entity: 'seller-request',
      entityId: id,
      ip,
      meta: {
        changes: [
          {
            field: 'agent',
            from: before.assignee?.displayName ?? null,
            to: person?.name ?? null,
          },
        ],
      },
    });
    if (!person || person.id === user.id) return;
    await this.brokerages.notifyStaff(() => Promise.resolve([person.email]), { kind: 'seller' });
  }

  /** Người được tự giao; không có thì các quản lý chia việc; công ty không có quản lý thì báo mọi agent. */
  private notify(brokerageId: string, assigned?: string): Promise<void> {
    return this.brokerages.notifyStaff(
      async () => {
        if (assigned) return [assigned];
        const managers = await this.brokerages.managerEmails(brokerageId);
        return managers.length > 0 ? managers : this.brokerages.agentEmails(brokerageId);
      },
      { kind: 'seller' },
    );
  }
}
