import { Injectable } from '@nestjs/common';
import type { ActivityAction, ActivityChange } from '@homes/shared';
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

/** Nhật ký thao tác nhạy cảm. */
@Injectable()
export class AuditService {
  constructor(private readonly audit: AuditRepository) {}

  record(entry: AuditEntry): Promise<void> {
    return this.audit.create(entry);
  }
}
