import { Injectable } from '@nestjs/common';
import { AuditRepository } from './audit.repository';

type AuditMeta = Record<string, string | number | boolean | null | string[]>;

export interface AuditEntry {
  actorId: string | null;
  brokerageId?: string | null;
  action: string;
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
