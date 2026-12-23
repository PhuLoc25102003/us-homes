import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ok } from '../../common/base/pagination';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { MailService } from '../../infrastructure/mail/mail.service';
import { newMessageMail, type NewMessage } from '../../infrastructure/mail/new-message-mail';
import { BrokeragesRepository, type SiteBrokerage } from './brokerages.repository';

@Injectable()
export class BrokeragesService {
  private readonly logger = new Logger(BrokeragesService.name);

  constructor(
    private readonly brokerages: BrokeragesRepository,
    private readonly config: ConfigService<Env, true>,
    private readonly mail: MailService,
  ) {}

  /**
   * Công ty đứng tên trang web: theo `SITE_BROKERAGE_ID`, hoặc công ty duy nhất trong database.
   * Có nhiều công ty mà chưa cấu hình thì trả `null`, không đoán, để dữ liệu khách không gửi nhầm.
   */
  async findSite(): Promise<SiteBrokerage | null> {
    const id = this.config.get('SITE_BROKERAGE_ID', { infer: true }) || undefined;
    const [first, second] = await this.brokerages.find(id, 2);
    return first && !second ? first : null;
  }

  /** Email quản lý của công ty. */
  managerEmails(brokerageId: string): Promise<string[]> {
    return this.brokerages.staffEmails(brokerageId, 'BROKER_ADMIN');
  }

  agentEmails(brokerageId: string): Promise<string[]> {
    return this.brokerages.staffEmails(brokerageId, 'AGENT');
  }

  /**
   * Báo nhân viên có tin mới. Tin của khách đã lưu rồi, nên tìm người nhận hay gửi mail hỏng thì chỉ
   * ghi log, không báo lỗi cho khách.
   */
  async notifyStaff(findEmails: () => Promise<string[]>, message: NewMessage): Promise<void> {
    try {
      const url = webPageUrl(
        this.config.get('CORS_ORIGINS', { infer: true }),
        'en',
        message.kind === 'buyer' ? '/account/inbox' : '/account/inbox?tab=sellers',
      );
      const emails = await findEmails();
      if (emails.length === 0) this.logger.warn('Có tin mới nhưng không có nhân viên nào để báo');
      for (const email of emails) this.mail.send(newMessageMail(email, message, url));
    } catch (error) {
      this.logger.error('Không báo được tin mới', error instanceof Error ? error.stack : undefined);
    }
  }

  async listNames() {
    return ok(await this.brokerages.listNames());
  }

  async getSite() {
    const site = await this.findSite();
    if (!site) return ok(null);
    const { id: _id, ...brokerage } = site;
    return ok(brokerage);
  }
}
