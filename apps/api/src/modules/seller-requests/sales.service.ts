import { HttpStatus, Injectable } from '@nestjs/common';
import {
  appLocaleSchema,
  ERROR_CODES,
  type CursorPagination,
  type MySale,
  type ReplyLeadInput,
  type SellerConversation,
} from '@homes/shared';
import { newestPage, ok } from '../../common/base/pagination';
import { toReply } from '../../common/base/replies';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { leadReplyMail } from '../../infrastructure/mail/lead-reply-mail';
import { MailService } from '../../infrastructure/mail/mail.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { HomeReportsService } from '../listings/home-reports.service';
import { SalesRepository } from './sales.repository';
import { isUnread, requestNotFound, scopeOf, toSale, toSaleHome } from './seller-requests.service';

/** Việc bán nhà sau khi đã gửi yêu cầu, từ phía chủ nhà và từ phía công ty. */
@Injectable()
export class SalesService {
  constructor(
    private readonly sales: SalesRepository,
    private readonly brokerages: BrokeragesService,
    private readonly reports: HomeReportsService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly live: LiveService,
  ) {}

  async listMine({ id }: CurrentUserData, query: CursorPagination) {
    const page = newestPage(await this.sales.listMine(id, query), query.limit);
    return {
      ...page,
      data: page.data.map(
        ({ assignee, brokerage, createdAt, listing, replies, _count, ...row }): MySale => ({
          ...row,
          ...toSale({ listing, replies, _count }),
          createdAt: createdAt.toISOString(),
          brokerageName: brokerage.name,
          agentName: assignee?.displayName ?? null,
        }),
      ),
    };
  }

  /** Số liệu căn nhà đã đăng từ yêu cầu của chính người gọi. */
  async myReport(id: string, { id: userId }: CurrentUserData) {
    const sale = await this.sales.findMine(id, userId);
    if (!sale?.listingId) throw requestNotFound();
    return this.reports.report(sale.listingId);
  }

  /** Chủ nhà viết liền nhiều lời thì agent chỉ nhận một mail, tới khi có người trả lời. */
  async replyAsOwner(id: string, { message }: ReplyLeadInput, { id: userId }: CurrentUserData) {
    const sale = await this.sales.findMine(id, userId);
    if (!sale) throw requestNotFound();
    const reply = await this.sales.addReply(id, userId, message, true);
    const { status, assignee, brokerageId, replies } = sale;
    this.live.changed({
      brokerageId,
      userIds: [userId, ...(assignee ? [assignee.id] : [])],
      requestId: id,
    });
    if (status !== 'new' && !replies[0]?.fromClient) {
      await this.brokerages.notifyStaff(
        () => this.brokerages.handlerEmails(assignee, brokerageId),
        { kind: 'seller-reply', requestId: id },
      );
    }
    return ok(toReply(reply));
  }

  private async find(id: string, user: CurrentUserData) {
    const scope = scopeOf(user);
    const sale = scope && (await this.sales.find(id, scope, user.id));
    if (!sale) throw requestNotFound();
    return { scope, sale };
  }

  /** Người gọi đang mở đúng yêu cầu này và đã được ghi nhật ký lúc mở, nên không ghi lần nữa. */
  async conversation(id: string, user: CurrentUserData) {
    const { sale } = await this.find(id, user);
    return ok<SellerConversation>({
      status: sale.status,
      isUnread: isUnread(sale),
      ...toSale(sale),
    });
  }

  async reply(id: string, { message }: ReplyLeadInput, user: CurrentUserData, ip: string) {
    const { sale } = await this.find(id, user);
    const { sender, address, locale } = sale;
    if (!sender || sender.deletedAt) {
      throw new AppError(
        ERROR_CODES.UNPROCESSABLE_ENTITY,
        'This homeowner has no account to read messages in',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const reply = await this.sales.addReply(id, user.id, message, false);
    this.live.changed({ brokerageId: user.brokerageId, userIds: [sender.id], requestId: id });
    await this.record('seller-request.reply', id, user, ip);
    // Lời đã nằm trên web, nên mail chỉ là báo thêm: hỏng thì không coi là lỗi.
    if (sender.emailVerified) {
      const writer = await this.sales.findWriter(user.id);
      this.mail.send(
        leadReplyMail({
          to: sender.email,
          locale: appLocaleSchema.catch('en').parse(locale),
          address,
          sender: { name: writer.displayName, address: writer.email },
          message,
        }),
      );
    }
    return ok(toReply(reply));
  }

  async setHome(id: string, listingId: string | null, user: CurrentUserData, ip: string) {
    const { scope, sale } = await this.find(id, user);
    const home = listingId === null ? null : await this.sales.findHome(listingId, scope);
    if (listingId !== null && !home) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Home not found', HttpStatus.NOT_FOUND);
    }
    if (!(await this.sales.setHome(id, scope, listingId))) throw requestNotFound();
    this.live.changed({
      brokerageId: user.brokerageId,
      userIds: sale.sender ? [sale.sender.id] : [],
      requestId: id,
    });
    await this.record('seller-request.listing', id, user, ip, {
      changes: [
        {
          field: 'home',
          from: sale.listing?.addressLine ?? null,
          to: home?.addressLine ?? null,
        },
      ],
    });
    return ok(toSaleHome(home));
  }

  private record(
    action: 'seller-request.reply' | 'seller-request.listing',
    entityId: string,
    user: CurrentUserData,
    ip: string,
    meta?: { changes: { field: string; from: string | null; to: string | null }[] },
  ) {
    const { id: actorId, brokerageId } = user;
    return this.audit.record({
      actorId,
      brokerageId,
      action,
      entity: 'seller-request',
      entityId,
      ip,
      meta,
    });
  }
}
