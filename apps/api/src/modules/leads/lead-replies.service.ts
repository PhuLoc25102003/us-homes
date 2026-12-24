import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import {
  appLocaleSchema,
  ERROR_CODES,
  type LeadReply,
  type ReplyLeadInput,
  type SentReply,
} from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { leadReplyMail } from '../../infrastructure/mail/lead-reply-mail';
import { MailService } from '../../infrastructure/mail/mail.service';
import { tryDeliver } from '../../infrastructure/mail/try-deliver';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { leadNotFound, workScopeOf } from './lead-access';
import { LeadRepliesRepository, type ReplyRow } from './lead-replies.repository';

export const toReply = ({ sender, createdAt, ...reply }: ReplyRow): LeadReply => ({
  ...reply,
  // Khách đã biết tên mình, còn hộp thư của công ty đã có tên khách trên tin.
  senderName: reply.fromClient ? null : (sender?.displayName ?? null),
  createdAt: createdAt.toISOString(),
});

/**
 * Nhân viên trả lời khách bằng mail của web; khách bấm trả lời mail thì thư về hộp mail của nhân viên.
 * Khách có tài khoản thì viết lại được ngay trên web.
 */
@Injectable()
export class LeadRepliesService {
  private readonly logger = new Logger(LeadRepliesService.name);

  constructor(
    private readonly replies: LeadRepliesRepository,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly brokerages: BrokeragesService,
    private readonly live: LiveService,
  ) {}

  /**
   * Gửi trước rồi mới lưu: trong hộp thư chỉ có lời khách thật sự nhận được. Mail hỏng mà khách có tài
   * khoản thì vẫn lưu, vì khách đọc được trên web.
   */
  async send(leadId: string, { message }: ReplyLeadInput, user: CurrentUserData, ip: string) {
    const lead = await this.replies.findRecipient(leadId, workScopeOf(user));
    if (!lead) throw leadNotFound();
    const { email, listing } = lead;
    if (!email) {
      throw new AppError(
        ERROR_CODES.UNPROCESSABLE_ENTITY,
        'This client left no email',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const sender = await this.replies.findSender(user.id);
    const emailed = await tryDeliver(
      this.mail,
      this.logger,
      leadReplyMail({
        to: email,
        locale: appLocaleSchema.catch('en').parse(lead.locale),
        address: `${listing.addressLine}, ${listing.city}, ${listing.state}`,
        sender: { name: sender.displayName, address: sender.email },
        message,
      }),
    );
    if (!emailed && (await this.replies.findClientUsers(leadId)).length === 0) {
      throw new AppError(
        ERROR_CODES.MAIL_FAILED,
        'The email could not be sent',
        HttpStatus.BAD_GATEWAY,
      );
    }
    const reply = await this.replies.add(leadId, user.id, message);
    await this.live.changedFor((onlineIds) => this.replies.findClientUsers(leadId, onlineIds));
    this.live.changed({ brokerageId: lead.brokerageId, leadId });
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.reply',
      entity: 'lead',
      entityId: leadId,
      ip,
    });
    return ok<SentReply>({ ...toReply(reply), emailed });
  }

  /** Khách viết liền nhiều lời thì agent chỉ nhận một mail, tới khi có người trả lời. */
  async sendFromClient(leadId: string, { message }: ReplyLeadInput, userId: string) {
    const lead = await this.replies.findSentLead(leadId, userId);
    if (!lead) throw leadNotFound();
    const reply = await this.replies.addFromClient(leadId, userId, message);
    const { status, assignee, brokerageId, listing, replies } = lead;
    this.live.changed({ brokerageId, userIds: assignee ? [assignee.id] : [], leadId });
    if (status !== 'new' && !replies[0]?.fromClient) {
      await this.brokerages.notifyStaff(
        () => this.brokerages.handlerEmails(assignee, brokerageId),
        {
          kind: 'reply',
          leadId,
          address: `${listing.addressLine}, ${listing.city}, ${listing.state}`,
        },
      );
    }
    return ok(toReply(reply));
  }
}
