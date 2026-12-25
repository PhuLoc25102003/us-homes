import { Injectable } from '@nestjs/common';
import type { SavedReply } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const SELECT = { id: true, text: true } as const;

/** Mọi câu lệnh đều kèm `userId`: câu của ai chỉ người đó đọc và xoá được. */
@Injectable()
export class SavedRepliesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  list(userId: string, take: number): Promise<SavedReply[]> {
    return this.prisma.savedReply.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: SELECT,
    });
  }

  find(userId: string, text: string): Promise<SavedReply | null> {
    return this.prisma.savedReply.findFirst({ where: { userId, text }, select: SELECT });
  }

  count(userId: string): Promise<number> {
    return this.prisma.savedReply.count({ where: { userId } });
  }

  create(userId: string, text: string): Promise<SavedReply> {
    return this.prisma.savedReply.create({ data: { userId, text }, select: SELECT });
  }

  /** Trả `false` khi người này không có câu đó. */
  async remove(id: string, userId: string): Promise<boolean> {
    const { count } = await this.prisma.savedReply.deleteMany({ where: { id, userId } });
    return count > 0;
  }
}
