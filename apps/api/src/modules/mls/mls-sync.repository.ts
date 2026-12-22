import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const KNOWN_SELECT = {
  id: true,
  externalId: true,
  status: true,
  deletedAt: true,
  sourceUpdatedAt: true,
  addressLine: true,
  city: true,
  state: true,
  postalCode: true,
  latitude: true,
  longitude: true,
  photos: { select: { url: true }, orderBy: { position: 'asc' } },
} satisfies Prisma.ListingSelect;
export type KnownHome = Prisma.ListingGetPayload<{ select: typeof KNOWN_SELECT }>;

/** Lỗi do dữ liệu của một nhà, không phải do database: bỏ nhà đó, làm tiếp nhà khác. */
export const isDataError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && /^P20[012]\d$/.test(error.code);

@Injectable()
export class MlsSyncRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Giữ nguồn này cho lượt `runId`. `null` khi máy chủ khác đang chạy. */
  async claim(source: string, runId: string, now: Date, lockedUntil: Date) {
    await this.prisma.listingSync.createMany({ data: { source }, skipDuplicates: true });
    const { count } = await this.prisma.listingSync.updateMany({
      where: { source, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
      data: { lockedBy: runId, lockedUntil },
    });
    if (count === 0) return null;
    return this.prisma.listingSync.findUnique({
      where: { source },
      select: { modifiedSince: true, reconciledAt: true },
    });
  }

  /** Ghi tiến độ hoặc gia hạn khoá. `false` khi khoá đã sang máy khác: phải dừng. */
  async advance(
    source: string,
    runId: string,
    data: Pick<
      Prisma.ListingSyncUncheckedUpdateManyInput,
      'modifiedSince' | 'reconciledAt' | 'lockedUntil'
    >,
  ): Promise<boolean> {
    const { count } = await this.prisma.listingSync.updateMany({
      where: { source, lockedBy: runId },
      data,
    });
    return count > 0;
  }

  async finish(source: string, runId: string, lastRunAt: Date, lastError: string | null) {
    await this.prisma.listingSync.updateMany({
      where: { source, lockedBy: runId },
      data: { lastRunAt, lastError, lockedBy: null, lockedUntil: null },
    });
  }

  /** Nhà đã nhập, kể cả nhà đang ẩn. */
  async findKnown(source: string, keys: string[]): Promise<Map<string, KnownHome>> {
    const rows = await this.prisma.listing.findMany({
      where: { source, externalId: { in: keys } },
      select: KNOWN_SELECT,
    });
    return new Map(rows.map((row) => [row.externalId ?? '', row]));
  }

  async create(
    data: Prisma.ListingUncheckedCreateInput,
    photos: Prisma.ListingPhotoCreateWithoutListingInput[],
  ): Promise<void> {
    await this.prisma.listing.create({
      data: {
        ...data,
        photos: { create: photos },
        priceEvents: { create: { priceUsd: data.priceUsd, status: data.status ?? 'active' } },
      },
      select: { id: true },
    });
  }

  /** Mã nhà của nguồn đang hiện là còn bán, kèm id. */
  async onMarket(source: string): Promise<Map<string, string>> {
    const rows = await this.prisma.listing.findMany({
      where: { source, deletedAt: null, status: { in: ['active', 'pending'] } },
      select: { id: true, externalId: true },
    });
    return new Map(rows.map(({ id, externalId }) => [externalId ?? '', id]));
  }
}
