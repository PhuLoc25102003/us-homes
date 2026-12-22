import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { appLocaleSchema, savedSearchFiltersSchema } from '@homes/shared';
import type { SavedSearchFilters } from '@homes/shared';
import {
  DIGEST_CRON,
  DIGEST_CRON_OPTIONS,
  DigestService,
} from '../../infrastructure/mail/digest.service';
import { newHomesMail } from '../../infrastructure/mail/new-homes-mail';
import { SavedSearchesRepository } from './saved-searches.repository';

type Recipient = Awaited<ReturnType<SavedSearchesRepository['usersToEmail']>>[number];

const later = (a: Date, b: Date | null) => (b && b > a ? b : a);
const toQuery = (filters: SavedSearchFilters) =>
  new URLSearchParams(
    Object.entries(filters).map(([key, value]): [string, string] => [key, String(value)]),
  ).toString();

/** Email báo nhà mới cho tìm kiếm đã lưu: mỗi người tối đa một email mỗi ngày. */
@Injectable()
export class SearchEmailsService {
  constructor(
    private readonly savedSearches: SavedSearchesRepository,
    private readonly digests: DigestService,
  ) {}

  @Cron(DIGEST_CRON, DIGEST_CRON_OPTIONS)
  run(): Promise<void> {
    return this.digests.runScheduled('báo nhà mới', () => this.sendDue(new Date()));
  }

  sendDue(now: Date): Promise<number> {
    return this.digests.sendDue(now, {
      page: (before, afterId, take) => this.savedSearches.usersToEmail(before, afterId, take),
      claim: ({ savedSearches }, before) =>
        this.savedSearches.claim(
          savedSearches.map(({ id }) => id),
          before,
          now,
        ),
      release: ({ savedSearches }) => this.savedSearches.release(savedSearches),
      compose: (user) => this.compose(user, now),
    });
  }

  async unsubscribe(token: string): Promise<void> {
    await this.savedSearches.stopEmails(await this.digests.readUnsubscribeToken('newHomes', token));
  }

  /** `null` khi không có nhà mới. */
  private async compose({ id: userId, email, savedSearches }: Recipient, now: Date) {
    const locale = appLocaleSchema.catch('en').parse(savedSearches[0]?.emailLocale);
    const searches = await Promise.all(
      savedSearches.map(async ({ filters: stored, lastViewedAt, emailCheckedAt }) => {
        const filters = savedSearchFiltersSchema.parse(stored);
        const since = later(lastViewedAt, emailCheckedAt);
        return {
          filters,
          count: await this.savedSearches.countNewHomesToEmail(filters, {
            since,
            until: now,
            allowsImported: this.digests.allowsImported,
          }),
          url: this.digests.webUrl(locale, `/homes?${toQuery(filters)}`),
        };
      }),
    );
    const withHomes = searches.filter(({ count }) => count > 0);
    if (withHomes.length === 0) return null;
    return newHomesMail({
      to: email,
      locale,
      searches: withHomes,
      footer: await this.digests.footer('newHomes', userId, locale),
    });
  }
}
