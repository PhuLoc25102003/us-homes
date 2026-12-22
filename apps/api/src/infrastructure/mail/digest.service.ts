import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ERROR_CODES, type AppLocale } from '@homes/shared';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import type { DigestFooter } from './digest-mail';
import { describeMailError, MailService, type Mail } from './mail.service';

/** Ngắn hơn một ngày để giờ gửi không bị lùi dần, vẫn không quá một email mỗi ngày. */
const INTERVAL_MS = 20 * 60 * 60_000;
const USERS_PER_PAGE = 100;

/** Giờ gửi: mỗi giờ trong ban ngày ở Mỹ, để lần gửi hỏng được thử lại trong ngày. */
export const DIGEST_CRON = '0 15-22 * * *';
export const DIGEST_CRON_OPTIONS = { timeZone: 'UTC', waitForCompletion: true };

/**
 * Mỗi loại mail một `audience`, nên link huỷ của loại này không huỷ được loại kia. `page` là tham
 * số để trang huỷ nhận của web biết đang huỷ loại nào.
 */
const KINDS = {
  newHomes: { audience: 'search-emails:unsubscribe', api: 'saved-searches', page: '' },
  priceCuts: { audience: 'price-emails:unsubscribe', api: 'saved-homes', page: '&from=prices' },
} as const;
type DigestKind = keyof typeof KINDS;

interface Recipient {
  id: string;
}

export interface DigestSource<T extends Recipient> {
  /** Người chưa được xét từ mốc `before`, id lớn hơn `afterId`, xếp theo id. */
  page(before: Date, afterId: string, take: number): Promise<T[]>;
  /** Giữ người này cho instance đang chạy. `false` khi instance khác đã nhận. */
  claim(user: T, before: Date): Promise<boolean>;
  release(user: T): Promise<void>;
  /** `null` khi không có gì để báo. */
  compose(user: T): Promise<Mail | null>;
}

/** Phần chung của mail gộp tin: chọn người nhận, không gửi trùng, địa chỉ công ty và link huỷ. */
@Injectable()
export class DigestService {
  private readonly logger = new Logger(DigestService.name);
  private readonly tokens = new JwtService();

  constructor(
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Thiếu địa chỉ công ty thì gửi là phạm luật, nên coi như chưa có tính năng này. */
  get isAvailable(): boolean {
    return this.config.get('MAIL_POSTAL_ADDRESS', { infer: true }) !== '';
  }

  /** Có được nêu nhà từ MLS trong email không: tuỳ hợp đồng với MLS. */
  get allowsImported(): boolean {
    return this.config.get('MLS_EMAILS_ALLOWED', { infer: true });
  }

  /** Việc theo lịch. Test tự gọi hàm gửi nên lịch không chạy. */
  async runScheduled(name: string, sendDue: () => Promise<number>): Promise<void> {
    if (!this.isAvailable || this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    try {
      this.logger.log(`Đã gửi ${await sendDue()} email ${name}`);
    } catch (error) {
      this.logger.error(`Không chạy được việc gửi email ${name}`, error);
    }
  }

  /** Trả về số email đã gửi. Hỏng ở một người thì vẫn gửi tiếp cho người khác. */
  async sendDue<T extends Recipient>(now: Date, source: DigestSource<T>): Promise<number> {
    const before = new Date(now.getTime() - INTERVAL_MS);
    let sent = 0;
    let afterId = '';
    for (;;) {
      const users = await source.page(before, afterId, USERS_PER_PAGE);
      for (const user of users) if (await this.sendTo(user, before, source)) sent += 1;
      const last = users.at(-1);
      if (!last || users.length < USERS_PER_PAGE) return sent;
      afterId = last.id;
    }
  }

  webUrl(locale: AppLocale, path: string): string {
    return webPageUrl(this.config.get('CORS_ORIGINS', { infer: true }), locale, path);
  }

  async footer(kind: DigestKind, userId: string, locale: AppLocale): Promise<DigestFooter> {
    const { audience, api, page } = KINDS[kind];
    // Không đặt hạn: link huỷ nhận trong mail cũ phải luôn dùng được.
    const token = await this.tokens.signAsync(
      {},
      { secret: this.config.get('AUTH_SECRET', { infer: true }), subject: userId, audience },
    );
    const apiUrl = this.config.get('API_PUBLIC_URL', { infer: true });
    return {
      postalAddress: this.config.get('MAIL_POSTAL_ADDRESS', { infer: true }),
      unsubscribePageUrl: this.webUrl(locale, `/unsubscribe?token=${token}${page}`),
      unsubscribeUrl: new URL(`/api/v1/${api}/unsubscribe?token=${token}`, apiUrl).href,
    };
  }

  /** Id người dùng trong link huỷ nhận. Mã sai hoặc của loại mail khác thì ném `LINK_INVALID`. */
  async readUnsubscribeToken(kind: DigestKind, token: string): Promise<string> {
    const secret = this.config.get('AUTH_SECRET', { infer: true });
    const payload = await this.tokens
      .verifyAsync<{ sub?: unknown }>(token, { secret, audience: KINDS[kind].audience })
      .catch(() => null);
    if (typeof payload?.sub !== 'string') {
      throw new AppError(
        ERROR_CODES.LINK_INVALID,
        'This link is not valid',
        HttpStatus.BAD_REQUEST,
      );
    }
    return payload.sub;
  }

  private async sendTo<T extends Recipient>(
    user: T,
    before: Date,
    source: DigestSource<T>,
  ): Promise<boolean> {
    if (!(await source.claim(user, before))) return false;
    try {
      const mail = await source.compose(user);
      if (mail) await this.mail.deliver(mail);
      return mail !== null;
    } catch (error) {
      this.logger.error(`Không gửi được email gộp tin: ${describeMailError(error)}`);
      await source.release(user);
      return false;
    }
  }
}
