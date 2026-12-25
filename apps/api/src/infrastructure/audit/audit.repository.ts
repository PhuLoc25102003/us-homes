import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Bảng chỉ thêm. Dòng đã ghi chỉ có số lần là tăng được, không có hàm sửa hay xoá nào khác. */
@Injectable()
export class AuditRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Dòng cùng việc, cùng người, cùng máy, ghi từ `since` tới giờ. */
  findSame(
    { actorId, action, entityId = null, ip = null }: Prisma.AuditLogUncheckedCreateInput,
    since: Date,
  ) {
    return this.prisma.auditLog.findFirst({
      where: { actorId, action, entityId, ip, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
  }

  /** Cộng ngay trong một câu lệnh, để hai lượt cùng lúc không mất lượt nào. */
  async addTo(id: string, count: number | null): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "AuditLog"
      SET "meta" = COALESCE("meta", '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
        'times', COALESCE(("meta"->>'times')::int, 1) + 1,
        'count', COALESCE(("meta"->>'count')::int, 0) + ${count}::int
      ))
      WHERE "id" = ${id}`;
  }

  async create(data: Prisma.AuditLogUncheckedCreateInput): Promise<void> {
    await this.prisma.auditLog.create({ data, select: { id: true } });
  }
}
