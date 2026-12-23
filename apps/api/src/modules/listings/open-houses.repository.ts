import { Injectable } from '@nestjs/common';
import type { TimeZone } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

/** Các buổi chưa kết thúc, gần nhất trước. Là hàm vì mốc tính theo lúc gọi. */
export const upcomingOpenHouses = (take?: number) =>
  ({
    where: { endsAt: { gt: new Date() } },
    select: { id: true, startsAt: true, endsAt: true, timeZone: true },
    orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    take,
  }) satisfies Prisma.OpenHouseFindManyArgs;

export type OpenHouseRow = Prisma.OpenHouseGetPayload<
  Pick<ReturnType<typeof upcomingOpenHouses>, 'select'>
>;

/** Ghi ngày sửa cho nhà. Dòng của nhà bị khoá tới hết transaction, nên không vượt được giới hạn. */
const touch = (tx: Prisma.TransactionClient, id: string) =>
  tx.listing.update({ where: { id }, data: { updatedAt: new Date() }, select: { id: true } });

@Injectable()
export class OpenHousesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  upcoming(listingId: string): Promise<OpenHouseRow[]> {
    const { where, ...rest } = upcomingOpenHouses();
    return this.prisma.openHouse.findMany({ where: { ...where, listingId }, ...rest });
  }

  /** Trả `null` khi nhà đã đủ `max` buổi. Bấm gửi hai lần thì trả lại buổi đã có. */
  add(
    listingId: string,
    data: { startsAt: Date; endsAt: Date; timeZone: TimeZone },
    max: number,
  ): Promise<OpenHouseRow | null> {
    return this.prisma.$transaction(async (tx) => {
      await touch(tx, listingId);
      const { where, ...rest } = upcomingOpenHouses();
      const current = await tx.openHouse.findMany({ where: { ...where, listingId }, ...rest });
      const same = current.find(
        ({ startsAt, endsAt }) => +startsAt === +data.startsAt && +endsAt === +data.endsAt,
      );
      if (same) return same;
      if (current.length >= max) return null;
      return tx.openHouse.create({ data: { ...data, listingId }, select: rest.select });
    });
  }

  /** Trả `false` khi nhà không có buổi này. */
  remove(listingId: string, id: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await touch(tx, listingId);
      const { count } = await tx.openHouse.deleteMany({ where: { id, listingId } });
      return count > 0;
    });
  }
}
