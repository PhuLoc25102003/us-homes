import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  appLocaleSchema,
  ERROR_CODES,
  MAX_SET_TOUR_DAYS,
  type AnswerTourInput,
  type ReplyTourInput,
  type SetTourInput,
  type Tour,
  type TourPart,
} from '@homes/shared';
import { createLinkToken, hashToken } from '../../common/base/link-token';
import { instantOf } from '../../common/base/local-time';
import { ok } from '../../common/base/pagination';
import { DAY_MS } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { tourTimeMail } from '../../infrastructure/mail/tour-time-mail';
import { tryDeliver } from '../../infrastructure/mail/try-deliver';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { leadNotFound, linkInvalid, workScopeOf } from './lead-access';
import { LeadRepliesRepository } from './lead-replies.repository';
import { LeadsRepository, toTour, type ClientKey } from './leads.repository';
import { ToursRepository, type TourKey } from './tours.repository';

/** Giờ đã chốt vẫn nằm trong một buổi, để danh sách hẹn xếp chung với tin chưa chốt giờ. */
const partOf = (time: string): TourPart =>
  time < '12:00' ? 'morning' : time < '17:00' ? 'afternoon' : 'evening';

/** Chốt giờ xem nhà: agent chọn giờ, khách trả lời bằng link riêng, không cần tài khoản. */
@Injectable()
export class ToursService {
  private readonly logger = new Logger(ToursService.name);

  constructor(
    private readonly tours: ToursRepository,
    private readonly leads: LeadsRepository,
    private readonly replies: LeadRepliesRepository,
    private readonly live: LiveService,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async set(id: string, { date, time, timeZone }: SetTourInput, user: CurrentUserData, ip: string) {
    const startsAt = instantOf(date, time, timeZone);
    const now = Date.now();
    if (+startsAt <= now || +startsAt > now + MAX_SET_TOUR_DAYS * DAY_MS) {
      throw new AppError(
        ERROR_CODES.TOUR_DATE,
        `Choose a time in the next ${MAX_SET_TOUR_DAYS} days`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const scope = workScopeOf(user);
    // Hẹn giờ cũng là đã trả lời khách.
    if (!(await this.leads.update(id, scope, { status: 'contacted' }))) throw leadNotFound();
    const { token, tokenHash } = createLinkToken();
    const lead = await this.tours.set(id, scope, {
      tourDate: new Date(date),
      tourPart: partOf(time),
      tourStartsAt: startsAt,
      tourTimeZone: timeZone,
      tourTokenHash: tokenHash,
    });
    if (!lead) throw leadNotFound();
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.tour',
      entity: 'lead',
      entityId: id,
      ip,
      meta: { startsAt: startsAt.toISOString() },
    });
    await this.live.changedFor((onlineIds) => this.replies.findClientUsers(id, onlineIds));
    const { email, listing, assignee, brokerage } = lead;
    const locale = appLocaleSchema.catch('en').parse(lead.locale);
    const emailed =
      email !== null &&
      (await tryDeliver(
        this.mail,
        this.logger,
        tourTimeMail({
          to: email,
          locale,
          address: `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`,
          startsAt,
          timeZone,
          agentName: assignee?.displayName ?? brokerage?.name ?? 'Homes',
          url: webPageUrl(
            this.config.get('CORS_ORIGINS', { infer: true }),
            locale,
            `/visit?token=${token}`,
          ),
        }),
      ));
    return ok({
      token,
      emailed,
      tour: {
        startsAt: startsAt.toISOString(),
        timeZone,
        reply: 'waiting',
        replyNote: '',
      } satisfies Tour,
    });
  }

  invite(token: string) {
    return this.find({ tokenHash: hashToken(token) });
  }

  private async find(key: TourKey) {
    const lead = await this.tours.findInvite(key);
    const tour = lead && toTour(lead);
    if (!tour) throw linkInvalid();
    return ok({
      ...tour,
      listing: { ...lead.listing, isRemoved: false },
      agentName: lead.assignee?.displayName ?? null,
    });
  }

  /** Khách đổi ý được tới giờ hẹn. */
  reply({ token, ...input }: ReplyTourInput) {
    return this.answer({ tokenHash: hashToken(token) }, input);
  }

  /** Trả lời từ trang tin nhắn của khách, không cần link. */
  replyAsClient(leadId: string, input: AnswerTourInput, client: ClientKey) {
    return this.answer({ leadId, client }, input);
  }

  private async answer(key: TourKey, input: AnswerTourInput) {
    const before = await this.tours.findInvite(key);
    if (!before || !(await this.tours.reply(key, before.id, input))) throw linkInvalid();
    const { id: leadId, assignee, brokerageId, listing, tourReply, tourReplyNote } = before;
    // Bấm hai lần thì agent chỉ nhận một mail.
    if (tourReply !== input.reply || tourReplyNote !== input.note) {
      this.live.changed({ brokerageId, userIds: assignee ? [assignee.id] : [], leadId });
      await this.brokerages.notifyStaff(
        () => this.brokerages.handlerEmails(assignee, brokerageId),
        {
          kind: 'tour',
          address: `${listing.addressLine}, ${listing.city}, ${listing.state}`,
          accepted: input.reply === 'accepted',
        },
      );
    }
    return this.find(key);
  }
}
