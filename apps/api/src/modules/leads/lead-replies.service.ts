import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { appLocaleSchema, ERROR_CODES, type LeadReply, type ReplyLeadInput } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { leadReplyMail } from '../../infrastructure/mail/lead-reply-mail';
import { MailService } from '../../infrastructure/mail/mail.service';
import { tryDeliver } from '../../infrastructure/mail/try-deliver';
import { leadNotFound, workScopeOf } from './lead-access';
import { LeadRepliesRepository, type ReplyRow } from './lead-replies.repository';

export const toReply = ({ sender, createdAt, ...reply }: ReplyRow): LeadReply => ({
  ...reply,
  senderName: sender?.displayName ?? null,
  createdAt: createdAt.toISOString(),
});

/** Nhân viên trả lời khách bằng mail của web. Khách bấm trả lời thì thư về hộp mail của nhân viên. */
@Injectable()
export class LeadRepliesService {
  private readonly logger = new Logger(LeadRepliesService.name);

  constructor(
    private readonly replies: LeadRepliesRepository,
    private readonly audit: AuditService,
    private readonly mail: MailService,
  ) {}

  /** Gửi trước rồi mới lưu: trong hộp thư chỉ có lời khách thật sự nhận được. */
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
    const sent = await tryDeliver(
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
    if (!sent) {
      throw new AppError(
        ERROR_CODES.MAIL_FAILED,
        'The email could not be sent',
        HttpStatus.BAD_GATEWAY,
      );
    }
    const reply = await this.replies.add(leadId, user.id, message);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.reply',
      entity: 'lead',
      entityId: leadId,
      ip,
    });
    return ok(toReply(reply));
  }
}
