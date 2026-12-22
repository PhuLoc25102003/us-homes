import { HttpStatus, Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { appLocaleSchema, ERROR_CODES, listingPath, type SearchEmailInput } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import {
  DIGEST_CRON,
  DIGEST_CRON_OPTIONS,
  DigestService,
} from '../../infrastructure/mail/digest.service';
import { priceCutsMail } from '../../infrastructure/mail/price-cuts-mail';
import { SavedHomesRepository } from './saved-homes.repository';

type Recipient = Awaited<ReturnType<SavedHomesRepository['priceAlertsToCheck']>>[number];
type SavedHomeEvents = Awaited<
  ReturnType<SavedHomesRepository['savedHomesWithPriceEvents']>
>[number];

/** So giá đầu khoảng với giá cuối khoảng: tăng, hoặc giảm rồi tăng lại, thì không báo. */
function toCut({ home, events }: SavedHomeEvents) {
  const [first, last] = [events[0], events.at(-1)];
  if (!first || !last) return null;
  const cutUsd = (first.previousPriceUsd ?? first.priceUsd) - last.priceUsd;
  return cutUsd > 0 ? { home, cutUsd, priceUsd: last.priceUsd } : null;
}

/** Email báo giảm giá các nhà đã lưu: mỗi người tối đa một email mỗi ngày, gộp mọi nhà. */
@Injectable()
export class PriceEmailsService {
  constructor(
    private readonly saved: SavedHomesRepository,
    private readonly digests: DigestService,
  ) {}

  async state(userId: string) {
    if (!this.digests.isAvailable) return ok({ email: 'unavailable' });
    return ok({ email: (await this.saved.findPriceAlert(userId)) ? 'on' : 'off' });
  }

  /** Tắt thì luôn được, kể cả khi server không còn gửi email. */
  async set(userId: string, { isOn, locale }: SearchEmailInput): Promise<void> {
    if (!isOn) return this.saved.stopPriceEmails(userId);
    if (!this.digests.isAvailable) {
      throw new AppError(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        'Emails about price cuts are not available',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return this.saved.startPriceEmails(userId, locale);
  }

  async unsubscribe(token: string): Promise<void> {
    await this.saved.stopPriceEmails(await this.digests.readUnsubscribeToken('priceCuts', token));
  }

  @Cron(DIGEST_CRON, DIGEST_CRON_OPTIONS)
  run(): Promise<void> {
    return this.digests.runScheduled('báo giảm giá', () => this.sendDue(new Date()));
  }

  sendDue(now: Date): Promise<number> {
    return this.digests.sendDue(now, {
      page: (before, afterId, take) => this.saved.priceAlertsToCheck(before, afterId, take),
      claim: ({ id }, before) => this.saved.claimPriceAlert(id, before, now),
      release: ({ id, checkedAt }) => this.saved.releasePriceAlert(id, checkedAt),
      compose: (user) => this.compose(user, now),
    });
  }

  private async compose({ id, email, locale: stored, checkedAt }: Recipient, now: Date) {
    const locale = appLocaleSchema.catch('en').parse(stored);
    const homes = await this.saved.savedHomesWithPriceEvents(id, {
      since: checkedAt,
      until: now,
      allowsImported: this.digests.allowsImported,
    });
    const cuts = homes.map(toCut).filter((cut) => cut !== null);
    if (cuts.length === 0) return null;
    return priceCutsMail({
      to: email,
      locale,
      cuts: cuts.map(({ home, priceUsd, cutUsd }) => ({
        address: `${home.addressLine}, ${home.city}, ${home.state}`,
        priceUsd,
        cutUsd,
        url: this.digests.webUrl(locale, listingPath(home)),
      })),
      footer: await this.digests.footer('priceCuts', id, locale),
    });
  }
}
