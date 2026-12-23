import { Injectable } from '@nestjs/common';
import type { UpdateListingPhotosInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const PHOTO_SELECT = {
  id: true,
  url: true,
  alt: true,
  width: true,
  height: true,
  light: true,
} satisfies Prisma.ListingPhotoSelect;
const IN_ORDER = [
  { position: 'asc' },
  { id: 'asc' },
] satisfies Prisma.ListingPhotoOrderByWithRelationInput[];

/** Ghi ngày sửa cho nhà. Dòng của nhà bị khoá tới hết transaction, nên hai lần đổi ảnh không đè nhau. */
const touch = (tx: Prisma.TransactionClient, listingId: string) =>
  tx.listing.update({
    where: { id: listingId },
    data: { updatedAt: new Date() },
    select: { brokerageId: true },
  });

@Injectable()
export class ListingPhotosRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  list(listingId: string) {
    return this.prisma.listingPhoto.findMany({
      where: { listingId },
      orderBy: IN_ORDER,
      select: PHOTO_SELECT,
    });
  }

  /** Thêm vào cuối. Trả `null` khi nhà đã đủ `max` ảnh. */
  add(
    listingId: string,
    data: { url: string; storageKey: string; width: number; height: number },
    max: number,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await touch(tx, listingId);
      const { _count, _max } = await tx.listingPhoto.aggregate({
        where: { listingId },
        _count: true,
        _max: { position: true },
      });
      if (_count >= max) return null;
      const position = (_max.position ?? -1) + 1;
      return tx.listingPhoto.create({
        data: { ...data, listingId, position },
        select: PHOTO_SELECT,
      });
    });
  }

  /** Trả `false` và không đổi gì khi có ảnh không thuộc nhà này. */
  update(listingId: string, photos: UpdateListingPhotosInput['photos']): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await touch(tx, listingId);
      const current = await tx.listingPhoto.findMany({
        where: { listingId },
        orderBy: IN_ORDER,
        select: { id: true },
      });
      const known = new Set(current.map(({ id }) => id));
      if (!photos.every(({ id }) => known.has(id))) return false;
      const sent = new Set(photos.map(({ id }) => id));
      const rest = current.filter(({ id }) => !sent.has(id));
      for (const [position, { id, ...data }] of [...photos, ...rest].entries()) {
        await tx.listingPhoto.update({ where: { id }, data: { ...data, position } });
      }
      return true;
    });
  }

  /** Trả `null` khi nhà không có ảnh này. */
  remove(listingId: string, id: string): Promise<{ brokerageId: string | null } | null> {
    return this.prisma.$transaction(async (tx) => {
      const listing = await touch(tx, listingId);
      const { count } = await tx.listingPhoto.deleteMany({ where: { id, listingId } });
      return count > 0 ? listing : null;
    });
  }
}
