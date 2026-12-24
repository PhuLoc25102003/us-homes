import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ERROR_CODES,
  type ActivityChange,
  type BrokerageSizeQuery,
  type UpdateBrokerageInput,
} from '@homes/shared';
import { needsMfa } from '../../common/auth/needs-mfa';
import { ok, pageOf } from '../../common/base/pagination';
import { isAwayOn, usToday } from '../../common/base/weeks';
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
  type Handler,
  type SiteBrokerage,
} from './brokerages.repository';

export const invalidAssignee = () =>
  new AppError(
    ERROR_CODES.UNPROCESSABLE_ENTITY,
    'Choose an active agent or manager of this brokerage',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

interface HomeOwner {
  agentId: string | null;
  brokerageId: string | null;
  agent: Handler | null;
}
interface Receiver {
  id: string | null;
  /** Tên để nói với khách. `null` khi quản lý còn phải chia, hoặc người này không đăng hồ sơ. */
  publicName: string | null;
  findEmails: () => Promise<string[]>;
}

const isActive = (person: Pick<Handler, 'deletedAt' | 'lockedAt'> | null) =>
  person !== null && !person.deletedAt && !person.lockedAt;

const INBOX_PATHS: Record<
  Exclude<NewMessage['kind'], 'homes' | 'reply' | 'seller-reply'>,
  string
> = {
  cover: '/account/inbox',
  buyer: '/account/inbox',
  tour: '/account/calendar?view=visits',
  seller: '/account/inbox?tab=sellers',
};
function inboxPath(message: NewMessage): string {
  if (message.kind === 'homes' || message.kind === 'reply') {
    return `/account/inbox/${message.leadId}`;
  }
  if (message.kind === 'seller-reply') {
    return `${INBOX_PATHS.seller}&message=${message.requestId}`;
  }
  return INBOX_PATHS[message.kind];
}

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

  /**
   * Khách mới tới tay ai. Agent của nhà nếu đi làm hôm nay, và cả ngày khách muốn xem nhà; không thì
   * người trực thay họ chọn; không có thì agent ít khách nhất, khi công ty bật tự giao; không nữa thì
   * vẫn đứng tên agent của nhà, họ nhận mail nếu hôm nay đi làm, không thì các quản lý chia.
   */
  async receiver(
    { agentId, agent, brokerageId }: HomeOwner,
    visitDay?: Date | null,
  ): Promise<Receiver> {
    const today = usToday();
    const days = visitDay ? [today, visitDay] : [today];
    const owner = isActive(agent) ? agent : null;
    const person =
      owner && !days.some((day) => isAwayOn(owner, day))
        ? owner
        : this.coverOf(owner, brokerageId, days);
    if (person) {
      return {
        id: person.id,
        publicName: person.agentProfile?.isPublished ? person.displayName : null,
        findEmails: () => Promise.resolve([person.email]),
      };
    }
    const next = brokerageId && (await this.nextAgent(brokerageId, days));
    if (next) {
      return {
        id: next.id,
        publicName: next.isPublished ? next.name : null,
        findEmails: () => Promise.resolve([next.email]),
      };
    }
    return {
      id: agentId,
      publicName: null,
      findEmails: async () => {
        if (owner && !isAwayOn(owner, today)) return [owner.email];
        const managers = brokerageId ? await this.managerEmails(brokerageId) : [];
        return managers.length === 0 && owner ? [owner.email] : managers;
      },
    };
  }

  /** Người trực thay, nếu còn trong công ty, vào được hộp thư và đi làm trong mọi ngày `days`. */
  private coverOf(person: Handler | null, brokerageId: string | null, days: Date[]) {
    const cover = person?.awayCover;
    if (!cover || !isActive(cover) || cover.role === 'BUYER') return null;
    if (cover.brokerageId === null || cover.brokerageId !== brokerageId) return null;
    if (needsMfa(cover.role, this.config) && !cover.mfaEnabled) return null;
    return days.some((day) => isAwayOn(cover, day)) ? null : cover;
  }

  /** Như `receiver` khi việc chưa gắn với agent nào. `null` khi không tự giao được. */
  nextAgent(brokerageId: string, days = [usToday()]) {
    return this.brokerages.nextAgent(brokerageId, needsMfa('AGENT', this.config), days);
  }

  /**
   * Khách đang có nhắn lại thì báo ai. Người phụ trách; họ đang nghỉ thì thêm người trực thay, không
   * có thì thêm các quản lý; không còn làm thì chỉ các quản lý.
   */
  async handlerEmails(person: Handler | null, brokerageId: string | null): Promise<string[]> {
    const today = usToday();
    const managers = () => (brokerageId ? this.managerEmails(brokerageId) : Promise.resolve([]));
    if (!person || !isActive(person)) return managers();
    if (!isAwayOn(person, today)) return [person.email];
    const cover = this.coverOf(person, brokerageId, [today]);
    return [...new Set([person.email, ...(cover ? [cover.email] : await managers())])];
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

  /** Đồng nghiệp chọn làm người trực thay được. */
  async colleagues(user: CurrentUserData) {
    const { data } = await this.assignees(user);
    return ok(data.filter(({ id }) => id !== user.id));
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
    const brokerage = brokerageId && (await this.brokerages.findOwn(brokerageId));
    if (!brokerage) throw forbiddenError();
    return ok(brokerage);
  }

  async updateMine(input: UpdateBrokerageInput, user: CurrentUserData, ip: string) {
    if (!user.brokerageId) throw forbiddenError();
    const next = {
      name: input.name,
      licenseNumber: input.licenseNumber || null,
      licenseState: input.licenseState || null,
      autoAssign: input.autoAssign,
    };
    const before = await this.brokerages.update(user.brokerageId, next);
    const after = { ...next, autoAssign: input.autoAssign ?? before.autoAssign };
    const onOff = (isOn: boolean) => (isOn ? 'on' : 'off');
    const changes = [
      ...(['name', 'licenseNumber', 'licenseState'] as const).map((field): ActivityChange => ({
        field,
        from: before[field],
        to: after[field],
      })),
      { field: 'autoAssign', from: onOff(before.autoAssign), to: onOff(after.autoAssign) },
    ].filter(({ from, to }) => from !== to);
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
