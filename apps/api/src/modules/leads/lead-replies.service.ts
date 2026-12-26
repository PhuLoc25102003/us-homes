import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, type ReplyLeadInput } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { toReply } from '../../common/base/replies';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { leadNotFound, workScopeOf } from './lead-access';
import { LeadRepliesRepository } from './lead-replies.repository';
import type { ClientKey } from './leads.repository';

/** Hai bên nhắn qua lại trong hộp thư. Mail cho khách gửi sau, xem `ReplyMailsService`. */
@Injectable()
export class LeadRepliesService {
  constructor(
    private readonly replies: LeadRepliesRepository,
    private readonly audit: AuditService,
    private readonly brokerages: BrokeragesService,
    private readonly live: LiveService,
  ) {}

  async send(leadId: string, { message }: ReplyLeadInput, user: CurrentUserData, ip: string) {
    const lead = await this.replies.findRecipient(leadId, workScopeOf(user));
    if (!lead) throw leadNotFound();
    if (!lead.email) {
      throw new AppError(
        ERROR_CODES.UNPROCESSABLE_ENTITY,
        'This client left no email',
        HttpStatus.UNPROCESSABLE_ENTITY,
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
    return ok(toReply(reply));
  }

  async retryMail(leadId: string, id: string, user: CurrentUserData): Promise<void> {
    if (!(await this.replies.retryMail(id, leadId, workScopeOf(user)))) throw leadNotFound();
  }

  /** Khách viết liền nhiều lời thì agent chỉ nhận một mail, tới khi có người trả lời. */
  async sendFromClient(leadId: string, { message }: ReplyLeadInput, client: ClientKey) {
    const lead = await this.replies.findSentLead(leadId, client);
    if (!lead) throw leadNotFound();
    const reply = await this.replies.addFromClient(leadId, client, message);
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
