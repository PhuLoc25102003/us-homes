import { Injectable } from '@nestjs/common';
import { MAX_NOTIFICATIONS } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { sentByUser, type LeadScope } from '../leads/leads.repository';
import { scopeWhere, type RequestScope } from '../seller-requests/seller-requests.repository';

const HOME = {
  id: true,
  addressLine: true,
  city: true,
  state: true,
  postalCode: true,
} satisfies Prisma.ListingSelect;

/** Nhà người này đã lưu, kèm lúc lưu: việc xảy ra trước đó thì họ đã thấy trên trang nhà rồi. */
const savedBy = (userId: string) => ({
  where: { deletedAt: null, saved: { some: { userId } } } satisfies Prisma.ListingWhereInput,
  select: { ...HOME, saved: { where: { userId }, select: { createdAt: true } } },
});

/**
 * Chuông không có bảng riêng: việc mới đọc thẳng từ dữ liệu gốc, nên không bao giờ lệch với nó. Mỗi
 * câu chỉ lấy vài dòng mới nhất.
 */
@Injectable()
export class NotificationsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async seenAt(userId: string): Promise<Date | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { notificationsSeenAt: true },
    });
    return user?.notificationsSeenAt ?? null;
  }

  /** Mốc chỉ đi tới: hai tab cùng mở thì tab cũ không kéo lùi lại. */
  async setSeenAt(userId: string, at: Date): Promise<void> {
    await this.prisma.user.updateMany({
      where: {
        id: userId,
        OR: [{ notificationsSeenAt: null }, { notificationsSeenAt: { lt: at } }],
      },
      data: { notificationsSeenAt: at },
    });
  }

  async readKeys(userId: string, keys: string[]): Promise<Set<string>> {
    const rows = await this.prisma.notificationRead.findMany({
      where: { userId, key: { in: keys } },
      select: { key: true },
    });
    return new Set(rows.map(({ key }) => key));
  }

  /** Lần gần nhất người này mở từng cuộc: theo mã tin của khách mua, hoặc mã yêu cầu của chủ nhà. */
  async openedAt(userId: string, leadIds: string[], requestIds: string[]) {
    const [leads, requests] = await Promise.all([
      this.prisma.lead.findMany({
        where: { id: { in: leadIds }, thread: { reads: { some: { userId } } } },
        select: {
          id: true,
          thread: { select: { reads: { where: { userId }, select: { readAt: true } } } },
        },
      }),
      this.prisma.sellerRequestRead.findMany({
        where: { userId, requestId: { in: requestIds } },
        select: { requestId: true, readAt: true },
      }),
    ]);
    return new Map([
      ...leads.flatMap(({ id, thread }) =>
        (thread?.reads ?? []).map(({ readAt }) => [id, readAt] as const),
      ),
      ...requests.map(({ requestId, readAt }) => [requestId, readAt] as const),
    ]);
  }

  async addReads(userId: string, keys: string[]): Promise<void> {
    await this.prisma.notificationRead.createMany({
      data: keys.map((key) => ({ userId, key })),
      skipDuplicates: true,
    });
  }

  /** Việc cũ hơn thì chuông không hiện nữa, nên dấu đã đọc của nó cũng thừa. */
  async dropReadsBefore(userId: string, before: Date): Promise<void> {
    await this.prisma.notificationRead.deleteMany({ where: { userId, readAt: { lt: before } } });
  }

  priceEvents(userId: string, since: Date) {
    const { where, select } = savedBy(userId);
    return this.prisma.listingPriceEvent.findMany({
      where: { createdAt: { gt: since }, previousPriceUsd: { not: null }, listing: where },
      orderBy: { createdAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: {
        id: true,
        createdAt: true,
        priceUsd: true,
        previousPriceUsd: true,
        status: true,
        listing: { select },
      },
    });
  }

  openHouses(userId: string, since: Date) {
    const { where, select } = savedBy(userId);
    return this.prisma.openHouse.findMany({
      where: { createdAt: { gt: since }, endsAt: { gt: new Date() }, listing: where },
      orderBy: { createdAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: { id: true, createdAt: true, startsAt: true, timeZone: true, listing: { select } },
    });
  }

  /** Công ty trả lời tin người này gửi, mỗi tin một lần mới nhất. */
  async agentReplies(userId: string, since: Date) {
    const lead = await sentByUser(this.prisma, userId);
    return this.prisma.leadReply.findMany({
      where: { createdAt: { gt: since }, fromClient: false, lead },
      orderBy: { createdAt: 'desc' },
      distinct: ['leadId'],
      take: MAX_NOTIFICATIONS,
      select: {
        id: true,
        createdAt: true,
        leadId: true,
        lead: { select: { listing: { select: HOME } } },
      },
    });
  }

  /** Nhà công ty chọn gửi cho người này. */
  async homesSent(userId: string, since: Date) {
    const lead = await sentByUser(this.prisma, userId);
    return this.prisma.homeSet.findMany({
      where: { createdAt: { gt: since }, lead },
      orderBy: { createdAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: { id: true, createdAt: true, leadId: true, _count: { select: { homes: true } } },
    });
  }

  /** Khách nhân viên tự nhập đã nói chuyện rồi, nên không phải tin mới với chính họ. */
  newClients(scope: LeadScope, since: Date) {
    return this.prisma.lead.findMany({
      where: {
        ...scope,
        createdAt: { gt: since },
        OR: [{ status: 'new' }, { firstRepliedAt: { not: null } }],
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: { id: true, createdAt: true, listing: { select: HOME } },
    });
  }

  /** Khách viết tiếp trong tin cũ, mỗi tin một lần mới nhất. */
  clientReplies(lead: LeadScope, since: Date) {
    return this.prisma.leadReply.findMany({
      where: { createdAt: { gt: since }, fromClient: true, lead },
      orderBy: { createdAt: 'desc' },
      distinct: ['leadId'],
      take: MAX_NOTIFICATIONS,
      select: {
        id: true,
        createdAt: true,
        leadId: true,
        lead: { select: { listing: { select: HOME } } },
      },
    });
  }

  visitReplies(scope: LeadScope, since: Date) {
    return this.prisma.lead.findMany({
      where: { ...scope, tourRepliedAt: { gt: since }, tourReply: { not: 'waiting' } },
      orderBy: { tourRepliedAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: { id: true, tourRepliedAt: true, tourReply: true, listing: { select: HOME } },
    });
  }

  homesAnswered(scope: LeadScope, since: Date) {
    return this.prisma.homeSet.findMany({
      where: { lead: scope, answeredAt: { gt: since } },
      orderBy: { answeredAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: { id: true, leadId: true, answeredAt: true },
    });
  }

  /** Công ty trả lời về nhà người này muốn bán, mỗi yêu cầu một lần mới nhất. */
  sellerAnswers(userId: string, since: Date) {
    return this.prisma.sellerReply.findMany({
      where: { createdAt: { gt: since }, fromClient: false, request: { senderId: userId } },
      orderBy: { createdAt: 'desc' },
      distinct: ['requestId'],
      take: MAX_NOTIFICATIONS,
      select: {
        id: true,
        createdAt: true,
        requestId: true,
        request: { select: { address: true } },
      },
    });
  }

  /** Chủ nhà viết tiếp, mỗi yêu cầu một lần mới nhất. */
  sellerMessages(scope: RequestScope, since: Date) {
    return this.prisma.sellerReply.findMany({
      where: { createdAt: { gt: since }, fromClient: true, request: scopeWhere(scope) },
      orderBy: { createdAt: 'desc' },
      distinct: ['requestId'],
      take: MAX_NOTIFICATIONS,
      select: { id: true, createdAt: true, requestId: true },
    });
  }

  sellerRequests(scope: RequestScope, since: Date) {
    return this.prisma.sellerRequest.findMany({
      where: { ...scopeWhere(scope), createdAt: { gt: since } },
      orderBy: { createdAt: 'desc' },
      take: MAX_NOTIFICATIONS,
      select: { id: true, createdAt: true },
    });
  }
}
