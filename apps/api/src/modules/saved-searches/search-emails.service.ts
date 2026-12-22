import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Cron } from '@nestjs/schedule';
import { appLocaleSchema, ERROR_CODES, savedSearchFiltersSchema } from '@homes/shared';
import type { SavedSearchFilters } from '@homes/shared';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { describeMailError, MailService } from '../../infrastructure/mail/mail.service';
import { newHomesMail } from '../../infrastructure/mail/new-homes-mail';
import { SavedSearchesRepository } from './saved-searches.repository';

/** Ngắn hơn một ngày để giờ gửi không bị lùi dần, vẫn không quá một email mỗi ngày. */
const INTERVAL_MS = 20 * 60 * 60_000;
const USERS_PER_PAGE = 100;
const TOKEN_AUDIENCE = 'search-emails:unsubscribe';

type Recipient = Awaited<ReturnType<SavedSearchesRepository['usersToEmail']>>[number];

const later = (a: Date, b: Date | null) => (b && b > a ? b : a);
const toQuery = (filters: SavedSearchFilters) =>
  new URLSearchParams(
    Object.entries(filters).map(([key, value]): [string, string] => [key, String(value)]),
  ).toString();

/** Email báo nhà mới cho tìm kiếm đã lưu: mỗi người tối đa một email mỗi ngày. */
@Injectable()
export class SearchEmailsService {
  private readonly logger = new Logger(SearchEmailsService.name);
  private readonly tokens = new JwtService();

  constructor(
    private readonly savedSearches: SavedSearchesRepository,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Thiếu địa chỉ công ty thì gửi là phạm luật, nên coi như chưa có tính năng này. */
  get isAvailable(): boolean {
    return this.config.get('MAIL_POSTAL_ADDRESS', { infer: true }) !== '';
  }

  /** Mỗi giờ trong ban ngày ở Mỹ (15 tới 22 giờ UTC), để lần gửi hỏng được thử lại trong ngày. */
  @Cron('0 15-22 * * *', { timeZone: 'UTC', waitForCompletion: true })
  async run(): Promise<void> {
    if (!this.isAvailable || this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    try {
      const sent = await this.sendDue(new Date());
      this.logger.log(`Đã gửi ${sent} email báo nhà mới`);
    } catch (error) {
      this.logger.error('Không chạy được việc báo nhà mới', error);
    }
  }

  /** Trả về số email đã gửi. Hỏng ở một người thì vẫn gửi tiếp cho người khác. */
  async sendDue(now: Date): Promise<number> {
    const before = new Date(now.getTime() - INTERVAL_MS);
    let sent = 0;
    let afterId = '';
    for (;;) {
      const users = await this.savedSearches.usersToEmail(before, afterId, USERS_PER_PAGE);
      for (const user of users) if (await this.sendTo(user, before, now)) sent += 1;
      const last = users.at(-1);
      if (!last || users.length < USERS_PER_PAGE) return sent;
      afterId = last.id;
    }
  }

  async unsubscribe(token: string): Promise<void> {
    const secret = this.config.get('AUTH_SECRET', { infer: true });
    const payload = await this.tokens
      .verifyAsync<{ sub?: unknown }>(token, { secret, audience: TOKEN_AUDIENCE })
      .catch(() => null);
    if (typeof payload?.sub !== 'string') {
      throw new AppError(
        ERROR_CODES.LINK_INVALID,
        'This link is not valid',
        HttpStatus.BAD_REQUEST,
      );
    }
    await this.savedSearches.stopEmails(payload.sub);
  }

  private async sendTo(user: Recipient, before: Date, now: Date): Promise<boolean> {
    const ids = user.savedSearches.map(({ id }) => id);
    if (!(await this.savedSearches.claim(ids, before, now))) return false;
    try {
      const mail = await this.compose(user, now);
      if (mail) await this.mail.deliver(mail);
      return mail !== null;
    } catch (error) {
      this.logger.error(`Không gửi được email báo nhà mới: ${describeMailError(error)}`);
      await this.savedSearches.release(user.savedSearches);
      return false;
    }
  }

  /** `null` khi không có nhà mới. */
  private async compose({ id: userId, email, savedSearches }: Recipient, now: Date) {
    const origins = this.config.get('CORS_ORIGINS', { infer: true });
    const locale = appLocaleSchema.catch('en').parse(savedSearches[0]?.emailLocale);
    const searches = await Promise.all(
      savedSearches.map(async ({ filters: stored, lastViewedAt, emailCheckedAt }) => {
        const filters = savedSearchFiltersSchema.parse(stored);
        const since = later(lastViewedAt, emailCheckedAt);
        return {
          filters,
          count: await this.savedSearches.countNewHomes(filters, since, now),
          url: webPageUrl(origins, locale, `/homes?${toQuery(filters)}`),
        };
      }),
    );
    const withHomes = searches.filter(({ count }) => count > 0);
    if (withHomes.length === 0) return null;

    // Không đặt hạn: link huỷ nhận trong mail cũ phải luôn dùng được.
    const token = await this.tokens.signAsync(
      {},
      {
        secret: this.config.get('AUTH_SECRET', { infer: true }),
        subject: userId,
        audience: TOKEN_AUDIENCE,
      },
    );
    const apiUrl = this.config.get('API_PUBLIC_URL', { infer: true });
    return newHomesMail({
      to: email,
      locale,
      searches: withHomes,
      postalAddress: this.config.get('MAIL_POSTAL_ADDRESS', { infer: true }),
      unsubscribePageUrl: webPageUrl(origins, locale, `/unsubscribe?token=${token}`),
      unsubscribeUrl: new URL(`/api/v1/saved-searches/unsubscribe?token=${token}`, apiUrl).href,
    });
  }
}
