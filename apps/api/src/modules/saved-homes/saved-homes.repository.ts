import { Injectable } from '@nestjs/common';
import type { AppLocale, Visit } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ACTIVE, cardSelect, emailable } from '../listings/listings.repository';

const UNIQUE_VIOLATION = 'P2002';
const FOREIGN_KEY_VIOLATION = 'P2003';

@Injectable()
export class SavedHomesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  count(userId: string): Promise<number> {
    return this.prisma.savedHome.count({ where: { userId } });
  }

  list(userId: string) {
    return this.prisma.savedHome.findMany({
      where: { userId, listing: { deletedAt: null } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { note: true, rating: true, checks: true, listing: { select: cardSelect() } },
    });
  }

  /** Trả `false` nếu listing không tồn tại. Lưu lại lần nữa thì bỏ qua. */
  async add(userId: string, listingId: string): Promise<boolean> {
    try {
      await this.prisma.savedHome.create({ data: { userId, listingId }, select: { userId: true } });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === UNIQUE_VIOLATION) return true;
        if (error.code === FOREIGN_KEY_VIOLATION) return false;
      }
      throw error;
    }
  }

  async remove(userId: string, listingId: string): Promise<void> {
    await this.prisma.savedHome.deleteMany({ where: { userId, listingId } });
  }

  /** Trả `false` nếu người này chưa lưu nhà đó. */
  async setNote(userId: string, listingId: string, note: string): Promise<boolean> {
    const { count } = await this.prisma.savedHome.updateMany({
      where: { userId, listingId },
      data: { note },
    });
    return count > 0;
  }

  /** Trả `false` nếu người này chưa lưu nhà đó. */
  async setVisit(userId: string, listingId: string, { rating, checks }: Visit): Promise<boolean> {
    const { count } = await this.prisma.savedHome.updateMany({
      where: { userId, listingId },
      data: { rating, checks },
    });
    return count > 0;
  }

  findPriceAlert(userId: string): Promise<{ userId: string } | null> {
    return this.prisma.priceAlert.findUnique({ where: { userId }, select: { userId: true } });
  }

  /** Bật lại khi đang bật chỉ đổi ngôn ngữ, giữ mốc cũ để không bỏ sót lần giảm giá nào. */
  async startPriceEmails(userId: string, locale: AppLocale): Promise<void> {
    await this.prisma.priceAlert.upsert({
      where: { userId },
      create: { userId, locale },
      update: { locale },
      select: { userId: true },
    });
  }

  async stopPriceEmails(userId: string): Promise<void> {
    await this.prisma.priceAlert.deleteMany({ where: { userId } });
  }

  /** Người nhận chưa được xét từ mốc `before`, theo thứ tự id để đọc từng trang. */
  async priceAlertsToCheck(before: Date, afterId: string, take: number) {
    const rows = await this.prisma.priceAlert.findMany({
      where: {
        userId: { gt: afterId },
        checkedAt: { lt: before },
        user: { emailVerified: true, deletedAt: null, lockedAt: null },
      },
      orderBy: { userId: 'asc' },
      take,
      select: { userId: true, locale: true, checkedAt: true, user: { select: { email: true } } },
    });
    return rows.map(({ userId, user, ...alert }) => ({ id: userId, email: user.email, ...alert }));
  }

  /** `false` khi một instance khác vừa nhận người này: câu UPDATE khoá dòng nên chỉ một bên thắng. */
  async claimPriceAlert(userId: string, before: Date, now: Date): Promise<boolean> {
    const { count } = await this.prisma.priceAlert.updateMany({
      where: { userId, checkedAt: { lt: before } },
      data: { checkedAt: now },
    });
    return count > 0;
  }

  /** Trả lại mốc cũ khi gửi hỏng, để lần chạy sau gửi lại. */
  async releasePriceAlert(userId: string, checkedAt: Date): Promise<void> {
    await this.prisma.priceAlert.updateMany({ where: { userId }, data: { checkedAt } });
  }

  /** Nhà đang bán mà người này lưu, có đổi giá trong khoảng `(since, until]`. Lần đổi cũ trước. */
  async savedHomesWithPriceEvents(
    userId: string,
    { since, until, allowsImported }: { since: Date; until: Date; allowsImported: boolean },
  ) {
    const range = { createdAt: { gt: since, lte: until } };
    const rows = await this.prisma.savedHome.findMany({
      where: {
        userId,
        listing: { ...ACTIVE, ...emailable(allowsImported), priceEvents: { some: range } },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        createdAt: true,
        listing: {
          select: {
            id: true,
            addressLine: true,
            city: true,
            state: true,
            postalCode: true,
            priceEvents: {
              where: range,
              orderBy: { createdAt: 'asc' },
              select: { createdAt: true, priceUsd: true, previousPriceUsd: true },
            },
          },
        },
      },
    });
    return rows.map(({ createdAt, listing: { priceEvents, ...home } }) => ({
      home,
      events: priceEvents.filter((event) => event.createdAt > createdAt),
    }));
  }
}
