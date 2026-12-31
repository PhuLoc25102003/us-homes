import { Injectable } from '@nestjs/common';
import type { CursorPagination, InboxQuery } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { decodeCursor, dueBy, handledBy, olderThan } from '../../common/base/pagination';
import { usToday } from '../../common/base/weeks';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { cardSelect } from '../listings/listings.repository';
import {
  matching,
  sentByClient,
  TOUR_SELECT,
  type ClientKey,
  type LeadScope,
} from './leads.repository';
import { placeLead } from './place-lead.repository';

/** Một khách hiếm khi hỏi nhiều căn hơn mức này với cùng một agent. */
const MAX_LEADS = 50;
/** Xếp chừng này tin mỗi lượt, để lần chạy đầu trên dữ liệu cũ không giữ database quá lâu. */
const LOOSE_BATCH = 500;
const NEWEST = [
  { createdAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.LeadOrderByWithRelationInput[];

export const ASKED_HOME_SELECT = {
  id: true,
  addressLine: true,
  city: true,
  state: true,
  postalCode: true,
  priceUsd: true,
  deletedAt: true,
  photos: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
} satisfies Prisma.ListingSelect;

/** Lời và lần gửi nhà mới nhất của một tin, để tóm tắt cuộc trò chuyện. */
const LATEST_SELECT = {
  message: true,
  replies: {
    orderBy: NEWEST,
    take: 1,
    select: { message: true, fromClient: true, createdAt: true },
  },
  homeSets: {
    orderBy: NEWEST,
    take: 1,
    select: { createdAt: true, _count: { select: { homes: true } } },
  },
  _count: { select: { replies: { where: { fromClient: false } } } },
} satisfies Prisma.LeadSelect;

const THREAD_LEAD_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  contactConsent: true,
  ...TOUR_SELECT,
  ...LATEST_SELECT,
  status: true,
  outcome: true,
  note: true,
  remindOn: true,
  createdAt: true,
  assignee: { select: { id: true, displayName: true } },
  listing: { select: ASKED_HOME_SELECT },
} satisfies Prisma.LeadSelect;

/** Luôn kèm lại phạm vi: dù cuộc trò chuyện có tin lạc vào thì cũng không ai đọc được tin ngoài quyền. */
const threadSelect = (scope: LeadScope, userId: string) =>
  ({
    id: true,
    lastAt: true,
    hasNews: true,
    reads: { where: { userId, isCurrent: true }, select: { userId: true } },
    user: { select: { image: true, sharesPhoto: true, deletedAt: true } },
    leads: { where: scope, orderBy: NEWEST, take: MAX_LEADS, select: THREAD_LEAD_SELECT },
  }) satisfies Prisma.ClientThreadSelect;

const clientThreadSelect = (mine: Prisma.LeadWhereInput) =>
  ({
    id: true,
    lastAt: true,
    leads: {
      where: mine,
      orderBy: NEWEST,
      take: MAX_LEADS,
      select: {
        id: true,
        ...TOUR_SELECT,
        ...LATEST_SELECT,
        createdAt: true,
        brokerage: { select: { name: true } },
        assignee: {
          select: { displayName: true, agentProfile: { select: { isPublished: true } } },
        },
        listing: { select: ASKED_HOME_SELECT },
      },
    },
  }) satisfies Prisma.ClientThreadSelect;

/** Đọc cursor xếp theo `lastAt`, rồi `id`. */
function quieterThan(cursor?: string): Prisma.ClientThreadWhereInput {
  const { t, id } = (cursor && decodeCursor(cursor)) || {};
  const at = new Date(typeof t === 'string' ? t : NaN);
  if (Number.isNaN(at.getTime()) || typeof id !== 'string') return {};
  return { OR: [{ lastAt: { lt: at } }, { lastAt: at, id: { lt: id } }] };
}

/** Còn một tin chờ thì cả cuộc còn chờ; đóng hết thì cả cuộc mới là đã đóng. */
function withStatus(status: InboxQuery['status']): Prisma.ClientThreadWhereInput {
  if (status === 'new') return { leads: { some: { status } } };
  if (status === 'contacted') return { leads: { some: { status }, none: { status: 'new' } } };
  if (status === 'closed') return { leads: { none: { status: { not: status } } } };
  return {};
}

const LATEST_FIRST = [
  { lastAt: 'desc' },
  { id: 'desc' },
] satisfies Prisma.ClientThreadOrderByWithRelationInput[];

@Injectable()
export class ThreadsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Khách vừa có việc mới thì đứng trước. */
  list(
    scope: LeadScope,
    userId: string,
    { status, agentId, due, cursor, limit, text }: InboxQuery & { text?: string },
  ) {
    return this.prisma.clientThread.findMany({
      where: {
        AND: [
          {
            leads: {
              some: {
                AND: [scope, handledBy(agentId), due ? dueBy(usToday()) : {}, matching(text)],
              },
            },
          },
          withStatus(status),
          quieterThan(cursor),
        ],
      },
      orderBy: LATEST_FIRST,
      take: limit + 1,
      select: threadSelect(scope, userId),
    });
  }

  /** Tìm bằng mã của cuộc trò chuyện hoặc của một tin trong đó. `null` khi ngoài phạm vi được xem. */
  find(id: string, scope: LeadScope, userId: string) {
    return this.prisma.clientThread.findFirst({
      where: {
        AND: [{ leads: { some: scope } }, { OR: [{ id }, { leads: { some: { id } } }] }],
      },
      select: threadSelect(scope, userId),
    });
  }

  /**
   * Số cuộc có việc mới mà người này chưa mở xem từ lúc đó. Đi từ tin lên cuộc trò chuyện: đi từ cuộc
   * xuống thì database phải mở từng cuộc của cả công ty, mà mọi nhân viên cùng hỏi lại mỗi khi có tin.
   */
  async countUnread(scope: LeadScope, userId: string): Promise<number> {
    const threads = await this.prisma.lead.groupBy({
      by: ['threadId'],
      where: {
        AND: [
          scope,
          { OR: [{ status: 'new' }, { thread: { hasNews: true } }] },
          { thread: { reads: { none: { userId, isCurrent: true } } } },
        ],
      },
    });
    return threads.length;
  }

  /** `false` khi ngoài phạm vi được xem. */
  async markRead(id: string, scope: LeadScope, userId: string): Promise<boolean> {
    const thread = await this.prisma.clientThread.findFirst({
      where: { id, leads: { some: scope } },
      select: { id: true },
    });
    if (!thread) return false;
    await this.prisma.threadRead.upsert({
      where: { userId_threadId: { userId, threadId: id } },
      create: { userId, threadId: id },
      update: { readAt: new Date(), isCurrent: true },
      select: { userId: true },
    });
    return true;
  }

  /** Các cuộc trò chuyện khác có khách dùng một trong những số này. */
  sharingPhones(scope: LeadScope, phones: string[]) {
    if (phones.length === 0) return [];
    return this.prisma.lead.findMany({
      where: { AND: [scope], phone: { in: phones }, threadId: { not: null } },
      orderBy: NEWEST,
      distinct: ['threadId', 'phone'],
      select: { threadId: true, phone: true, name: true },
    });
  }

  listForClient(mine: Prisma.LeadWhereInput, { cursor, limit }: CursorPagination) {
    return this.prisma.clientThread.findMany({
      where: { AND: [{ leads: { some: mine } }, quieterThan(cursor)] },
      orderBy: LATEST_FIRST,
      take: limit + 1,
      select: clientThreadSelect(mine),
    });
  }

  findForClient(id: string, mine: Prisma.LeadWhereInput) {
    return this.prisma.clientThread.findFirst({
      where: { id, leads: { some: mine } },
      select: clientThreadSelect(mine),
    });
  }

  /** Điều kiện chọn tin của chính khách này. */
  sentBy(client: ClientKey) {
    return sentByClient(this.prisma, client);
  }

  findLead(id: string) {
    return this.prisma.lead.findUnique({ where: { id }, select: { threadId: true, email: true } });
  }

  /**
   * Câu hỏi, lời nhắn và nhà đã gửi của những tin khớp `lead`, mới nhất trước. Mỗi loại lấy đủ một trang
   * rồi trộn lại, nên trang nào cũng đủ và đúng thứ tự.
   */
  async turns(lead: Prisma.LeadWhereInput, { cursor, limit }: CursorPagination) {
    const page = { orderBy: NEWEST, take: limit + 1 };
    const older = olderThan(cursor);
    const [asked, said, homes] = await Promise.all([
      this.prisma.lead.findMany({
        ...page,
        where: { AND: [lead, older] },
        select: {
          id: true,
          createdAt: true,
          message: true,
          tourDate: true,
          tourPart: true,
          senderId: true,
          thread: { select: { userId: true } },
          listing: { select: ASKED_HOME_SELECT },
        },
      }),
      this.prisma.leadReply.findMany({
        ...page,
        where: { AND: [{ lead }, older] },
        select: {
          id: true,
          leadId: true,
          createdAt: true,
          message: true,
          fromClient: true,
          mail: true,
          sender: { select: { displayName: true } },
        },
      }),
      this.prisma.homeSet.findMany({
        ...page,
        where: { AND: [{ lead }, older] },
        select: {
          id: true,
          leadId: true,
          createdAt: true,
          message: true,
          openedAt: true,
          lead: { select: { assignee: { select: { displayName: true } } } },
          homes: {
            orderBy: { position: 'asc' },
            select: { opinion: true, listing: { select: { ...cardSelect(), deletedAt: true } } },
          },
        },
      }),
    ]);
    return [
      ...asked.map((row) => ({ kind: 'asked' as const, ...row })),
      ...said.map((row) => ({ kind: 'said' as const, ...row })),
      ...homes.map((row) => ({ kind: 'homes' as const, ...row })),
    ]
      .sort((a, b) => +b.createdAt - +a.createdAt || (a.id < b.id ? 1 : -1))
      .slice(0, limit + 1);
  }

  async markSeen(id: string, mine: Prisma.LeadWhereInput): Promise<boolean> {
    const { count } = await this.prisma.clientThread.updateMany({
      where: { id, leads: { some: mine } },
      data: { clientSeenAt: new Date() },
    });
    return count > 0;
  }

  /**
   * Tin chưa thuộc cuộc nào: có từ trước bảng này, hoặc do bản API cũ ghi trong lúc đang triển khai. Dọn
   * luôn cuộc không còn tin nào, vì vẫn giữ email của khách.
   */
  async tidy(): Promise<number> {
    const loose = await this.prisma.lead.findMany({
      where: { threadId: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: LOOSE_BATCH,
      select: { id: true },
    });
    for (const { id } of loose) await this.prisma.$transaction((tx) => placeLead(tx, id));
    await this.prisma.clientThread.deleteMany({
      where: { leads: { none: {} }, createdAt: { lt: new Date(Date.now() - 3_600_000) } },
    });
    return loose.length;
  }
}
