import { Injectable } from '@nestjs/common';
import { REPORT_TOURS } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

@Injectable()
export class HomeReportsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  findLink(listingId: string) {
    return this.prisma.listingReportLink.findUnique({
      where: { listingId },
      select: { createdAt: true },
    });
  }

  /** Mỗi nhà một link: mã mới thay mã cũ. */
  async saveLink(listingId: string, tokenHash: string): Promise<void> {
    const link = { tokenHash, createdAt: new Date() };
    await this.prisma.listingReportLink.upsert({
      where: { listingId },
      create: { listingId, ...link },
      update: link,
      select: { listingId: true },
    });
  }

  async removeLink(listingId: string): Promise<boolean> {
    const { count } = await this.prisma.listingReportLink.deleteMany({ where: { listingId } });
    return count > 0;
  }

  /** Nhà đã gỡ thì link ngừng chạy, khôi phục nhà thì chạy lại. */
  async findListingId(tokenHash: string): Promise<string | null> {
    const link = await this.prisma.listingReportLink.findFirst({
      where: { tokenHash, listing: { deletedAt: null } },
      select: { listingId: true },
    });
    return link?.listingId ?? null;
  }

  /** Chỉ đếm, không đọc tên hay nội dung tin nào. */
  async interest(listingId: string, from: Date, today: Date) {
    const upcoming = {
      listingId,
      tourDate: { gte: today },
      status: { not: 'closed' },
    } satisfies Prisma.LeadWhereInput;
    const [
      saved,
      messages,
      tours,
      upcomingCount,
      next,
      savedByWeek,
      messagesByWeek,
      views,
      viewsByWeek,
    ] = await Promise.all([
      this.prisma.savedHome.count({ where: { listingId } }),
      this.prisma.lead.count({ where: { listingId } }),
      this.prisma.lead.count({ where: { listingId, tourDate: { not: null } } }),
      this.prisma.lead.count({ where: upcoming }),
      this.prisma.lead.findMany({
        where: upcoming,
        select: { tourDate: true, tourPart: true },
        orderBy: [{ tourDate: 'asc' }, { tourPart: 'asc' }, { id: 'asc' }],
        take: REPORT_TOURS,
      }),
      this.countByWeek(Prisma.sql`"SavedHome"`, listingId, from),
      this.countByWeek(Prisma.sql`"Lead"`, listingId, from),
      this.prisma.listingViewDay.aggregate({ where: { listingId }, _sum: { count: true } }),
      this.viewsByWeek(listingId, from),
    ]);
    return {
      saved,
      messages,
      tours,
      upcomingCount,
      next,
      savedByWeek,
      messagesByWeek,
      views: views._sum.count ?? 0,
      viewsByWeek,
    };
  }

  /** Cộng một lượt xem cho hôm nay. Nhà không còn trên trang thì không làm gì. */
  async addView(listingId: string, day: Date): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO "ListingViewDay" ("listingId", "day")
      SELECT "id", ${day}::date FROM "Listing" WHERE "id" = ${listingId} AND "deletedAt" IS NULL
      ON CONFLICT ("listingId", "day") DO UPDATE SET "count" = "ListingViewDay"."count" + 1
    `;
  }

  private async viewsByWeek(listingId: string, from: Date) {
    const rows = await this.prisma.$queryRaw<{ week: string; count: number }[]>`
      SELECT to_char(date_trunc('week', "day"), 'YYYY-MM-DD') AS week, sum("count")::int AS count
      FROM "ListingViewDay" WHERE "listingId" = ${listingId} AND "day" >= ${from}::date
      GROUP BY 1
    `;
    return new Map(rows.map(({ week, count }) => [week, count]));
  }

  private async countByWeek(table: Prisma.Sql, listingId: string, from: Date) {
    const rows = await this.prisma.$queryRaw<{ week: string; count: number }[]>`
      SELECT to_char(date_trunc('week', "createdAt"), 'YYYY-MM-DD') AS week, count(*)::int AS count
      FROM ${table} WHERE "listingId" = ${listingId} AND "createdAt" >= ${from}
      GROUP BY 1
    `;
    return new Map(rows.map(({ week, count }) => [week, count]));
  }
}
