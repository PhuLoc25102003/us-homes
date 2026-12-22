import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Bảng chỉ thêm, không có hàm sửa hay xoá. */
@Injectable()
export class AuditRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async create(data: Prisma.AuditLogUncheckedCreateInput): Promise<void> {
    await this.prisma.auditLog.create({ data, select: { id: true } });
  }
}
