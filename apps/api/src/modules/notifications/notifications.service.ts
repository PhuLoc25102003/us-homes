import { Injectable } from '@nestjs/common';
import { MAX_NOTIFICATIONS, NOTIFICATION_DAYS, type Notification } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { workScopeOf } from '../leads/lead-access';
import { scopeOf as requestScopeOf } from '../seller-requests/seller-requests.service';
import { NotificationsRepository } from './notifications.repository';

const DAY_MS = 86_400_000;

/** Bỏ `isNew`: tính một chỗ, sau khi gộp. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type News = DistributiveOmit<Notification, 'isNew' | 'at'> & { at: Date };

type SavedRow = { createdAt: Date; listing: { saved: { createdAt: Date }[] } };
const isAfterSaving = ({ createdAt, listing }: SavedRow) =>
  listing.saved.some((saved) => createdAt > saved.createdAt);

const homeOf = <T extends { saved: unknown }>({ saved: _saved, ...home }: T) => home;

@Injectable()
export class NotificationsService {
  constructor(private readonly notifications: NotificationsRepository) {}

  async list(user: CurrentUserData) {
    const since = new Date(Date.now() - NOTIFICATION_DAYS * DAY_MS);
    const isAgent = user.role === 'AGENT' || user.role === 'BROKER_ADMIN';
    const [seenAt, saved, work] = await Promise.all([
      this.notifications.seenAt(user.id),
      this.aboutSavedHomes(user.id, since),
      isAgent ? this.aboutClients(user, since) : [],
    ]);
    const news = [...saved, ...work]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, MAX_NOTIFICATIONS);
    return ok(
      news.map((item) => ({
        ...item,
        at: item.at.toISOString(),
        isNew: seenAt === null || item.at > seenAt,
      })),
    );
  }

  /** Không nhận mốc ở tương lai, nếu không việc sắp tới bị coi là đã xem. */
  seen(userId: string, upTo: Date): Promise<void> {
    return this.notifications.setSeenAt(userId, new Date(Math.min(upTo.getTime(), Date.now())));
  }

  private async aboutSavedHomes(userId: string, since: Date): Promise<News[]> {
    const [events, openHouses] = await Promise.all([
      this.notifications.priceEvents(userId, since),
      this.notifications.openHouses(userId, since),
    ]);
    return [
      ...events.filter(isAfterSaving).flatMap((event): News[] => {
        const { id, createdAt: at, priceUsd, status } = event;
        const home = homeOf(event.listing);
        const cutUsd = (event.previousPriceUsd ?? priceUsd) - priceUsd;
        if (cutUsd > 0) return [{ kind: 'price_cut', id, at, home, priceUsd, cutUsd }];
        // Cùng giá nghĩa là lần này đổi trạng thái. Tăng giá thì không báo.
        return cutUsd === 0 ? [{ kind: 'home_status', id, at, home, status }] : [];
      }),
      ...openHouses
        .filter(isAfterSaving)
        .map(({ id, createdAt, startsAt, timeZone, listing }): News => ({
          kind: 'open_house',
          id,
          at: createdAt,
          home: homeOf(listing),
          startsAt: startsAt.toISOString(),
          timeZone,
        })),
    ];
  }

  private async aboutClients(user: CurrentUserData, since: Date): Promise<News[]> {
    const scope = workScopeOf(user);
    const requestScope = requestScopeOf(user);
    const [clients, replies, answers, requests] = await Promise.all([
      this.notifications.newClients(scope, since),
      this.notifications.visitReplies(scope, since),
      this.notifications.homesAnswered(scope, since),
      requestScope ? this.notifications.sellerRequests(requestScope, since) : [],
    ]);
    return [
      ...clients.map(({ id, createdAt, listing }): News => ({
        kind: 'new_client',
        id,
        at: createdAt,
        home: listing,
        leadId: id,
      })),
      ...replies.flatMap(({ id, tourRepliedAt, tourReply, listing }): News[] =>
        tourRepliedAt
          ? [
              {
                kind: 'visit_reply',
                id: `${id}-visit`,
                at: tourRepliedAt,
                home: listing,
                leadId: id,
                accepted: tourReply === 'accepted',
              },
            ]
          : [],
      ),
      ...answers.flatMap(({ id, leadId, answeredAt }): News[] =>
        answeredAt ? [{ kind: 'homes_answered', id, at: answeredAt, leadId }] : [],
      ),
      ...requests.map(({ id, createdAt }): News => ({ kind: 'seller_request', id, at: createdAt })),
    ];
  }
}
