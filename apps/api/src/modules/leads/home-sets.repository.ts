import { Injectable } from '@nestjs/common';
import type { CreateHomeSetInput, ReceivedOpinionInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import { ACTIVE, cardSelect } from '../listings/listings.repository';
import {
  sameClient,
  sentByClient,
  sentByUser,
  type ClientContact,
  type ClientKey,
  type LeadScope,
} from './leads.repository';
import { clientActed, touchThread } from './place-lead.repository';

/** Tìm bộ nhà bằng mã trong link, hoặc bằng tin của chính khách này. */
export type HomeSetKey = { tokenHash: string } | { id: string; leadId: string; client: ClientKey };

/** Link còn hạn. Tin đã đóng là khách đã mua hoặc thôi tìm. */
const openLink = (tokenHash: string) =>
  ({
    tokenHash,
    expiresAt: { gt: new Date() },
    lead: { status: { not: 'closed' } },
  }) satisfies Prisma.HomeSetWhereInput;

const OFFERED_HOMES = () =>
  ({
    where: { listing: { deletedAt: null } },
    orderBy: { position: 'asc' },
    select: { opinion: true, listing: { select: cardSelect() } },
  }) satisfies Prisma.HomeSet$homesArgs;

const LEAD_HANDLER = {
  brokerageId: true,
  assignee: { select: HANDLER_SELECT },
} satisfies Prisma.LeadSelect;

@Injectable()
export class HomeSetsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Số nhà đang bán mà nhân viên này thấy ở trang quản lý. */
  countSendable(ids: string[], user: { id: string; brokerageId: string | null }) {
    return this.prisma.listing.count({
      where: {
        ...ACTIVE,
        id: { in: ids },
        OR: [
          { agentId: user.id },
          ...(user.brokerageId ? [{ brokerageId: user.brokerageId }] : []),
        ],
      },
    });
  }

  async create(
    leadId: string,
    { listingIds, message }: CreateHomeSetInput,
    { tokenHash, expiresAt }: { tokenHash: string; expiresAt: Date },
  ) {
    const [set] = await this.prisma.$transaction([
      this.prisma.homeSet.create({
        data: {
          leadId,
          message,
          tokenHash,
          expiresAt,
          homes: { create: listingIds.map((listingId, position) => ({ listingId, position })) },
        },
        select: {
          lead: {
            select: {
              email: true,
              locale: true,
              assignee: { select: { displayName: true } },
              brokerage: { select: { name: true } },
            },
          },
        },
      }),
      touchThread(this.prisma, leadId),
    ]);
    return set;
  }

  /** Mọi bộ nhà đã gửi cho khách này, mới nhất trước. */
  list(scope: LeadScope, contact: ClientContact, cursor: string | undefined, take: number) {
    return this.prisma.homeSet.findMany({
      where: { AND: [{ lead: { AND: [scope, sameClient(contact)] } }, olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: {
        id: true,
        message: true,
        createdAt: true,
        openedAt: true,
        leadId: true,
        homes: {
          orderBy: { position: 'asc' },
          select: { opinion: true, listing: { select: { ...cardSelect(), deletedAt: true } } },
        },
      },
    });
  }

  findOpen(tokenHash: string) {
    return this.prisma.homeSet.findFirst({
      where: openLink(tokenHash),
      select: {
        id: true,
        message: true,
        lead: { select: { id: true, ...LEAD_HANDLER } },
        homes: OFFERED_HOMES(),
      },
    });
  }

  /** `null` khi tin không phải của người này. */
  async received(leadId: string, userId: string, cursor: string | undefined, take: number) {
    const mine = await sentByUser(this.prisma, userId);
    const lead = await this.prisma.lead.findFirst({
      where: { AND: [{ id: leadId }, mine] },
      select: { id: true },
    });
    if (!lead) return null;
    return this.prisma.homeSet.findMany({
      where: { AND: [{ leadId }, olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: { id: true, message: true, createdAt: true, homes: OFFERED_HOMES() },
    });
  }

  async markOpened(ids: string[]): Promise<void> {
    await this.prisma.homeSet.updateMany({
      where: { id: { in: ids }, openedAt: null },
      data: { openedAt: new Date() },
    });
  }

  /** Mọi nhà đã gửi trong một cuộc trò chuyện, chỉ của những tin khớp `mine`. */
  async markOpenedIn(threadId: string, mine: Prisma.LeadWhereInput): Promise<void> {
    await this.prisma.homeSet.updateMany({
      where: { lead: { AND: [mine], threadId }, openedAt: null },
      data: { openedAt: new Date() },
    });
  }

  /** Khách đã đăng nhập thì không cần link còn hạn. */
  private async whereOf(key: HomeSetKey): Promise<Prisma.HomeSetWhereInput> {
    if ('tokenHash' in key) return openLink(key.tokenHash);
    return {
      id: key.id,
      lead: { AND: [{ id: key.leadId }, await sentByClient(this.prisma, key.client)] },
    };
  }

  /** `null` khi link hết chạy hoặc nhà không có trong bộ. `isFirst`: khách trả lời lần đầu. */
  async setOpinion(key: HomeSetKey, { listingId, opinion }: ReceivedOpinionInput) {
    const set = await this.prisma.homeSet.findFirst({
      where: await this.whereOf(key),
      select: { id: true, lead: { select: { id: true, ...LEAD_HANDLER } } },
    });
    if (!set) return null;
    const { count } = await this.prisma.homeSetItem.updateMany({
      where: { listingId, setId: set.id, listing: { deletedAt: null } },
      data: { opinion },
    });
    if (count === 0) return null;
    const first = await this.prisma.homeSet.updateMany({
      where: { id: set.id, answeredAt: null },
      data: { answeredAt: new Date() },
    });
    if (first.count > 0) await clientActed(this.prisma, set.lead.id);
    return { lead: set.lead, isFirst: first.count > 0 };
  }
}
