import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ERROR_CODES,
  type ActivityChange,
  type Brokerage,
  type BrokerageSizeQuery,
  type UpdateBrokerageInput,
} from '@homes/shared';
import { ok, pageOf } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { newMessageMail, type NewMessage } from '../../infrastructure/mail/new-message-mail';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import {
  type AssigneeRow,
  BrokeragesRepository,
  type SiteBrokerage,
} from './brokerages.repository';

export const invalidAssignee = () =>
  new AppError(
    ERROR_CODES.UNPROCESSABLE_ENTITY,
    'Choose an active agent or manager of this brokerage',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

const INBOX_PATHS: Record<Exclude<NewMessage['kind'], 'homes'>, string> = {
  buyer: '/account/inbox',
  tour: '/account/inbox?tab=tours',
  seller: '/account/inbox?tab=sellers',
};
const inboxPath = (message: NewMessage) =>
  message.kind === 'homes' ? `/account/inbox/${message.leadId}` : INBOX_PATHS[message.kind];

@Injectable()
export class BrokeragesService {
  private readonly logger = new Logger(BrokeragesService.name);

  constructor(
    private readonly brokerages: BrokeragesRepository,
    private readonly config: ConfigService<Env, true>,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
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

  /** Người phụ trách; không có ai đang hoạt động thì các quản lý của công ty. */
  async handlerEmails(
    person: { email: string; deletedAt: Date | null; lockedAt: Date | null } | null,
    brokerageId: string | null,
  ): Promise<string[]> {
    if (person && !person.deletedAt && !person.lockedAt) return [person.email];
    return brokerageId ? this.managerEmails(brokerageId) : [];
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
        inboxPath(message),
      );
      const emails = await findEmails();
      if (emails.length === 0) this.logger.warn('Có tin mới nhưng không có nhân viên nào để báo');
      for (const email of emails) this.mail.send(newMessageMail(email, message, url));
    } catch (error) {
      this.logger.error('Không báo được tin mới', error instanceof Error ? error.stack : undefined);
    }
  }

  /** Quản lý giao việc cho người của công ty mình, ADMIN cho người của mọi công ty. */
  private async findAssignees(user: CurrentUserData, id?: string): Promise<AssigneeRow[]> {
    if (user.role === 'ADMIN') return this.brokerages.listAssignees(null, id);
    return user.brokerageId ? this.brokerages.listAssignees(user.brokerageId, id) : [];
  }

  async assignees(user: CurrentUserData) {
    const rows = await this.findAssignees(user);
    return ok(rows.map(({ email: _email, ...person }) => person));
  }

  /** Người sắp nhận việc. Báo lỗi nếu người này không nhận được, hoặc không thuộc công ty của `user`. */
  async assignee(id: string, user: CurrentUserData): Promise<AssigneeRow> {
    const [person] = await this.findAssignees(user, id);
    if (!person) throw invalidAssignee();
    return person;
  }

  async sizes({ text, ...paging }: BrokerageSizeQuery) {
    const { skip, meta } = pageOf(paging, await this.brokerages.count(text));
    return { meta, data: await this.brokerages.sizes(text, skip, meta.limit) };
  }

  async listNames() {
    return ok(await this.brokerages.listNames());
  }

  async mine({ brokerageId }: CurrentUserData) {
    const [row] = brokerageId ? await this.brokerages.find(brokerageId, 1) : [];
    if (!row) throw forbiddenError();
    const { id: _id, ...brokerage } = row;
    return ok(brokerage);
  }

  async updateMine(input: UpdateBrokerageInput, user: CurrentUserData, ip: string) {
    if (!user.brokerageId) throw forbiddenError();
    const after: Brokerage = {
      name: input.name,
      licenseNumber: input.licenseNumber || null,
      licenseState: input.licenseState || null,
    };
    const before = await this.brokerages.update(user.brokerageId, after);
    const changes = (['name', 'licenseNumber', 'licenseState'] as const)
      .map((field): ActivityChange => ({ field, from: before[field], to: after[field] }))
      .filter(({ from, to }) => from !== to);
    if (changes.length > 0) {
      await this.audit.record({
        actorId: user.id,
        brokerageId: user.brokerageId,
        action: 'brokerage.update',
        entity: 'brokerage',
        entityId: user.brokerageId,
        ip,
        meta: { changes },
      });
      await this.webCache.refresh(['brokerage', 'listings']);
    }
    return ok(after);
  }

  async getSite() {
    const site = await this.findSite();
    if (!site) return ok(null);
    const { id: _id, ...brokerage } = site;
    return ok(brokerage);
  }
}
