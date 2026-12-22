import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  actorId: string | null;
  brokerageId?: string | null;
  action: string;
  entity: string;
  entityId?: string;
  ip?: string;
  meta?: Prisma.InputJsonValue;
}

/** Nhật ký thao tác nhạy cảm. Bảng chỉ thêm, không có hàm sửa hay xoá. */
@Injectable()
export class AuditService extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({ data: entry, select: { id: true } });
  }
}
