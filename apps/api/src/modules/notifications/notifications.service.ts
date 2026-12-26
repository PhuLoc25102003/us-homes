import { Injectable } from '@nestjs/common';
import { MAX_NOTIFICATIONS, NOTIFICATION_DAYS, type Notification } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { workScopeOf } from '../leads/lead-access';
import { scopeOf as requestScopeOf } from '../seller-requests/seller-requests.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { NotificationsRepository } from './notifications.repository';

const DAY_MS = 86_400_000;

/** Bỏ các trường tính chung một chỗ sau khi gộp. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type News = DistributiveOmit<Notification, 'isNew' | 'isRead' | 'key' | 'at'> & { at: Date };

type SavedRow = { createdAt: Date; listing: { saved: { createdAt: Date }[] } };
const isAfterSaving = ({ createdAt, listing }: SavedRow) =>
  listing.saved.some((saved) => createdAt > saved.createdAt);

const keyOf = ({ kind, id, at }: News) => `${kind}:${id}:${at.getTime()}`;

/** Nhà đổi trạng thái qua lại thì chỉ báo trạng thái bây giờ. `events` mới nhất trước. */
function latestStatusOnly(news: News[]): News[] {
  const told = new Set<string>();
  return news.filter((item) => {
    if (item.kind !== 'home_status') return true;
    const isRepeat = told.has(item.home.id);
    told.add(item.home.id);
    return !isRepeat;
  });
}

const homeOf = <T extends { saved: unknown }>({ saved: _saved, ...home }: T) => home;

@Injectable()
export class NotificationsService {
  constructor(
    private readonly notifications: NotificationsRepository,
    private readonly live: LiveService,
  ) {}

  /** Vé để trình duyệt mở đường WebSocket, thay cho cookie phiên. */
  async liveTicket({ id, brokerageId }: CurrentUserData) {
    return ok({ ticket: await this.live.ticket({ userId: id, brokerageId }) });
  }

  async list(user: CurrentUserData) {
    const since = new Date(Date.now() - NOTIFICATION_DAYS * DAY_MS);
    const isAgent = user.role === 'AGENT' || user.role === 'BROKER_ADMIN';
    const [seenAt, saved, answers, homes, sales, work] = await Promise.all([
      this.notifications.seenAt(user.id),
      this.aboutSavedHomes(user.id, since),
      this.notifications.agentReplies(user.id, since),
      this.notifications.homesSent(user.id, since),
      this.notifications.sellerAnswers(user.id, since),
      isAgent ? this.aboutClients(user, since) : [],
    ]);
    const news = latestStatusOnly([
      ...saved,
      ...answers.map(({ id, createdAt, leadId, lead }): News => ({
        kind: 'agent_reply',
        id,
        at: createdAt,
        home: lead.listing,
        leadId,
      })),
      ...homes.map(({ id, createdAt, leadId, _count }): News => ({
        kind: 'homes_sent',
        id,
        at: createdAt,
        leadId,
        count: _count.homes,
      })),
      ...sales.map(({ id, createdAt, requestId, request }): News => ({
        kind: 'seller_reply',
        id,
        at: createdAt,
        requestId,
        address: request.address,
      })),
      ...work,
    ])
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, MAX_NOTIFICATIONS);
    const [read, openedAt] = await Promise.all([
      this.notifications.readKeys(user.id, news.map(keyOf)),
      this.notifications.openedAt(
        user.id,
        news.flatMap((item) => ('leadId' in item ? item.leadId : [])),
        news.flatMap((item) => ('requestId' in item ? item.requestId : [])),
      ),
    ]);
    /** Đã mở cuộc trò chuyện sau việc này thì khỏi bấm lại trong chuông. */
    const isOpened = (item: News) => {
      const id = 'leadId' in item ? item.leadId : 'requestId' in item ? item.requestId : '';
      const at = openedAt.get(id);
      return at !== undefined && at >= item.at;
    };
    return ok(
      news.map((item) => ({
        ...item,
        key: keyOf(item),
        isRead: read.has(keyOf(item)) || isOpened(item),
        at: item.at.toISOString(),
        isNew: seenAt === null || item.at > seenAt,
      })),
    );
  }

  /** Mã lạ chỉ thành một dòng vô hại của chính người gọi, và tự bị dọn. */
  async read(userId: string, keys: string[]): Promise<void> {
    await this.notifications.addReads(userId, keys);
    await this.notifications.dropReadsBefore(
      userId,
      new Date(Date.now() - NOTIFICATION_DAYS * DAY_MS),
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
    const [clients, messages, replies, answers, requests, sellerMessages] = await Promise.all([
      this.notifications.newClients(scope, since),
      this.notifications.clientReplies(scope, since),
      this.notifications.visitReplies(scope, since),
      this.notifications.homesAnswered(scope, since),
      requestScope ? this.notifications.sellerRequests(requestScope, since) : [],
      requestScope ? this.notifications.sellerMessages(requestScope, since) : [],
    ]);
    return [
      ...clients.map(({ id, createdAt, listing }): News => ({
        kind: 'new_client',
        id,
        at: createdAt,
        home: listing,
        leadId: id,
      })),
      ...messages.map(({ id, createdAt, leadId, lead }): News => ({
        kind: 'client_reply',
        id,
        at: createdAt,
        home: lead.listing,
        leadId,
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
      ...requests.map(({ id, createdAt }): News => ({
        kind: 'seller_request',
        id,
        at: createdAt,
        requestId: id,
      })),
      ...sellerMessages.map(({ id, createdAt, requestId }): News => ({
        kind: 'seller_message',
        id,
        at: createdAt,
        requestId,
      })),
    ];
  }
}
