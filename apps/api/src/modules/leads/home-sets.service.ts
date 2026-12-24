import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  appLocaleSchema,
  ERROR_CODES,
  HOME_SET_DAYS,
  type CreateHomeSetInput,
  type CursorPagination,
  type HomeOffer,
  type HomeOpinionInput,
  type ReceivedHomes,
  type ReceivedOpinionInput,
} from '@homes/shared';
import { createLinkToken, hashToken } from '../../common/base/link-token';
import { newestPage, ok } from '../../common/base/pagination';
import { DAY_MS } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { homeSetMail } from '../../infrastructure/mail/home-set-mail';
import { LiveService } from '../../infrastructure/live/live.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { tryDeliver } from '../../infrastructure/mail/try-deliver';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { toCard } from '../listings/listings.service';
import { HomeSetsRepository, type HomeSetKey } from './home-sets.repository';
import { LeadRepliesRepository } from './lead-replies.repository';
import { leadNotFound, linkInvalid, workScopeOf } from './lead-access';
import { LeadsRepository } from './leads.repository';

/** Nhân viên chọn vài căn cho khách, khách bấm thích hoặc không ở link riêng, không cần tài khoản. */
@Injectable()
export class HomeSetsService {
  private readonly logger = new Logger(HomeSetsService.name);

  constructor(
    private readonly sets: HomeSetsRepository,
    private readonly leads: LeadsRepository,
    private readonly replies: LeadRepliesRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly live: LiveService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async create(leadId: string, input: CreateHomeSetInput, user: CurrentUserData, ip: string) {
    const count = input.listingIds.length;
    if ((await this.sets.countSendable(input.listingIds, user)) !== count) {
      throw new AppError(
        ERROR_CODES.LISTING_NOT_FOUND,
        'One of these homes is no longer for sale',
        HttpStatus.NOT_FOUND,
      );
    }
    // Gửi nhà cũng là đã trả lời khách.
    if (!(await this.leads.update(leadId, workScopeOf(user), { status: 'contacted' }))) {
      throw leadNotFound();
    }
    const { token, tokenHash } = createLinkToken();
    const expiresAt = new Date(Date.now() + HOME_SET_DAYS * DAY_MS);
    const { lead } = await this.sets.create(leadId, input, { tokenHash, expiresAt });
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.homes',
      entity: 'lead',
      entityId: leadId,
      ip,
      meta: { count },
    });
    await this.live.changedFor((onlineIds) => this.replies.findClientUsers(leadId, onlineIds));
    const locale = appLocaleSchema.catch('en').parse(lead.locale);
    const emailed =
      lead.email !== null &&
      (await tryDeliver(
        this.mail,
        this.logger,
        homeSetMail({
          to: lead.email,
          locale,
          agentName: lead.assignee?.displayName ?? lead.brokerage?.name ?? 'Homes',
          message: input.message,
          url: webPageUrl(
            this.config.get('CORS_ORIGINS', { infer: true }),
            locale,
            `/homes-for-you?token=${token}`,
          ),
        }),
      ));
    return ok({ token, emailed });
  }

  async list(leadId: string, { cursor, limit }: CursorPagination, user: CurrentUserData) {
    const scope = workScopeOf(user);
    const client = await this.leads.findClient(leadId, scope);
    if (!client) throw leadNotFound();
    const page = newestPage(await this.sets.list(scope, client, cursor, limit + 1), limit);
    return {
      ...page,
      data: page.data.map(({ createdAt, openedAt, homes, ...set }) => ({
        ...set,
        createdAt: createdAt.toISOString(),
        openedAt: openedAt?.toISOString() ?? null,
        homes: homes.map(({ opinion, listing }) => ({
          ...toCard(listing),
          isRemoved: listing.deletedAt !== null,
          opinion,
        })),
      })),
    };
  }

  async open(token: string) {
    const set = await this.sets.findOpen(hashToken(token));
    // Mọi căn đều đã gỡ thì không còn gì để xem.
    if (!set || set.homes.length === 0) throw linkInvalid();
    await this.sets.markOpened([set.id]);
    return ok({
      agentName: set.lead.assignee?.displayName ?? null,
      message: set.message,
      homes: set.homes.map(({ listing, opinion }) => ({ ...toCard(listing), opinion })),
    } satisfies HomeOffer);
  }

  /** Nhà agent gửi trong một tin của chính khách. Tải về là khách đã thấy. */
  async received(leadId: string, { cursor, limit }: CursorPagination, userId: string) {
    const rows = await this.sets.received(leadId, userId, cursor, limit + 1);
    if (!rows) throw leadNotFound();
    const page = newestPage(rows, limit);
    await this.sets.markOpened(page.data.map(({ id }) => id));
    return {
      ...page,
      data: page.data.map(({ createdAt, homes, ...set }): ReceivedHomes => ({
        ...set,
        createdAt: createdAt.toISOString(),
        homes: homes.map(({ listing, opinion }) => ({ ...toCard(listing), opinion })),
      })),
    };
  }

  setOpinion({ token, ...input }: HomeOpinionInput): Promise<void> {
    return this.answer({ tokenHash: hashToken(token) }, input);
  }

  /** Trả lời từ trang tin nhắn của khách, không cần link. */
  setOpinionAsClient(key: Exclude<HomeSetKey, { tokenHash: string }>, input: ReceivedOpinionInput) {
    return this.answer(key, input);
  }

  /** Khách bấm vài căn liền nhau, nên chỉ lần đầu tiên gửi mail cho agent. */
  private async answer(key: HomeSetKey, input: ReceivedOpinionInput): Promise<void> {
    const saved = await this.sets.setOpinion(key, input);
    if (!saved) throw linkInvalid();
    const { lead, isFirst } = saved;
    this.live.changed({
      brokerageId: lead.brokerageId,
      userIds: lead.assignee ? [lead.assignee.id] : [],
      leadId: lead.id,
    });
    if (!isFirst) return;
    await this.brokerages.notifyStaff(
      () => this.brokerages.handlerEmails(lead.assignee, lead.brokerageId),
      { kind: 'homes', leadId: lead.id },
    );
  }
}
