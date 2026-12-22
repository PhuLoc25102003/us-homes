import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StorageRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Những file trong danh sách mà nhà hoặc hồ sơ agent đang dùng. */
  async keysInUse(keys: string[]): Promise<Set<string | null>> {
    const [photos, profiles] = await Promise.all([
      this.prisma.listingPhoto.findMany({
        where: { storageKey: { in: keys } },
        select: { storageKey: true },
      }),
      this.prisma.agentProfile.findMany({
        where: { photoKey: { in: keys } },
        select: { photoKey: true },
      }),
    ]);
    return new Set([
      ...photos.map(({ storageKey }) => storageKey),
      ...profiles.map(({ photoKey }) => photoKey),
    ]);
  }
}
