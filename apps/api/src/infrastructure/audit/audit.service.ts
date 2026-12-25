import { Injectable } from '@nestjs/common';
import { MERGED_ACTIONS, type ActivityAction, type ActivityChange } from '@homes/shared';
import { AuditRepository } from './audit.repository';

type AuditMeta = Record<string, string | number | boolean | null | string[] | ActivityChange[]>;

export interface AuditEntry {
  actorId: string | null;
  brokerageId?: string | null;
  /** Thao tác mới phải khai báo trong `ACTIVITY_ACTIONS`, để trang lịch sử hiện được. */
  action: ActivityAction;
  entity: string;
  entityId?: string;
  ip?: string;
  meta?: AuditMeta;
}

const MERGE_MS = 3_600_000;

/** Nhật ký thao tác nhạy cảm. */
@Injectable()
export class AuditService {
  constructor(private readonly audit: AuditRepository) {}

  /** Việc trong `MERGED_ACTIONS` làm lại trong một giờ thì cộng vào dòng cũ, không thêm dòng. */
  async record(entry: AuditEntry): Promise<void> {
    const same =
      MERGED_ACTIONS.includes(entry.action) &&
      (await this.audit.findSame(entry, new Date(Date.now() - MERGE_MS)));
    if (!same) return this.audit.create(entry);
    const count = entry.meta?.count;
    await this.audit.addTo(same.id, typeof count === 'number' ? count : null);
  }
}
