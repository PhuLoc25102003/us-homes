import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { appLocaleSchema } from '@homes/shared';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { chatMail } from '../../infrastructure/mail/chat-mail';
import { LiveService } from '../../infrastructure/live/live.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { tryDeliver } from '../../infrastructure/mail/try-deliver';
import { ChatLinksService } from './chat-links.service';
import { LeadRepliesRepository } from './lead-replies.repository';

/** Agent ngừng viết chừng này thì gửi, để vài câu ngắn liền nhau chỉ thành một mail. */
const QUIET_MS = 60_000;
/** Viết mãi không ngừng thì cũng không để khách chờ quá mức này. */
const MAX_WAIT_MS = 5 * 60_000;
/** Đang gửi mà quá lâu là tiến trình đã dừng giữa chừng. Không gửi lại, vì có thể khách đã nhận. */
const STUCK_MS = 10 * 60_000;

type PendingReply = Awaited<ReturnType<LeadRepliesRepository['pendingMails']>>[number];

/** Gửi mail những lời agent đã viết trong hộp thư mà khách chưa đọc trên web. */
@Injectable()
export class ReplyMailsService {
  private readonly logger = new Logger(ReplyMailsService.name);

  constructor(
    private readonly replies: LeadRepliesRepository,
    private readonly links: ChatLinksService,
    private readonly mail: MailService,
    private readonly live: LiveService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Test tự gọi `sendDue` nên lịch không chạy. */
  @Cron('*/20 * * * * *', { waitForCompletion: true })
  async run(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    try {
      await this.sendDue(new Date());
    } catch (error) {
      this.logger.error('Không chạy được việc gửi mail trả lời khách', error);
    }
  }

  /** Mỗi cuộc trò chuyện, mỗi địa chỉ một mail. */
  async sendDue(now: Date): Promise<void> {
    await this.replies.failStuckMails(new Date(+now - STUCK_MS));
    const groups = new Map<string, PendingReply[]>();
    for (const reply of await this.replies.pendingMails()) {
      const key = `${reply.lead.threadId ?? reply.lead.id} ${reply.lead.email ?? ''}`;
      groups.set(key, [...(groups.get(key) ?? []), reply]);
    }
    for (const group of groups.values()) {
      const [first, last] = [group[0]!, group.at(-1)!];
      const isDue = +now - +last.createdAt >= QUIET_MS || +now - +first.createdAt >= MAX_WAIT_MS;
      if (isDue) await this.send(group, now);
    }
  }

  private async send(group: PendingReply[], now: Date): Promise<void> {
    const seenAt = group[0]!.lead.thread?.clientSeenAt ?? null;
    const isRead = ({ createdAt }: PendingReply) => seenAt !== null && createdAt <= seenAt;
    await this.replies.finishMails(
      group.filter(isRead).map(({ id }) => id),
      'read',
    );
    const unread = group.filter((reply) => !isRead(reply));
    // Máy chủ khác đã nhận lời nào thì thôi lời đó.
    const claimed = await this.replies.claimMails(
      unread.map(({ id }) => id),
      now,
    );
    const due = unread.filter(({ id }) => claimed.has(id));
    const last = due.at(-1);
    if (!last) return;
    const { lead } = last;
    const ids = due.map(({ id }) => id);
    // Người viết đã rời đi thì không còn hộp mail để khách trả lời.
    if (!lead.email || !last.sender) return this.fail(ids, last.leadId, lead.brokerageId);
    const locale = appLocaleSchema.catch('en').parse(lead.locale);
    // Khách có tài khoản thì vào trang tin nhắn của họ; khách vãng lai mở bằng link riêng.
    const path = lead.thread?.userId
      ? '/account/messages'
      : `/chat?token=${await this.links.create(last.leadId)}`;
    const isSent = await tryDeliver(
      this.mail,
      this.logger,
      chatMail({
        to: lead.email,
        locale,
        name: lead.name,
        address: `${lead.listing.addressLine}, ${lead.listing.city}, ${lead.listing.state}`,
        sender: { name: last.sender.displayName, address: last.sender.email },
        messages: due.map(({ message }) => message),
        url: webPageUrl(this.config.get('CORS_ORIGINS', { infer: true }), locale, path),
      }),
    );
    if (isSent) await this.replies.finishMails(ids, 'sent');
    else await this.fail(ids, last.leadId, lead.brokerageId);
  }

  /** Hộp thư đang mở hiện ngay dưới lời đó là khách chưa nhận được. */
  private async fail(ids: string[], leadId: string, brokerageId: string | null): Promise<void> {
    await this.replies.finishMails(ids, 'failed');
    this.live.changed({ brokerageId, leadId });
  }
}
