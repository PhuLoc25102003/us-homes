import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { CARD_SELECT } from '../listings/listings.repository';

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

  async list(userId: string) {
    const rows = await this.prisma.savedHome.findMany({
      where: { userId, listing: { deletedAt: null } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { listing: { select: CARD_SELECT } },
    });
    return rows.map((row) => row.listing);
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
}
