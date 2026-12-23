import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, type Device } from '@homes/shared';
import Bowser from 'bowser';
import type { FastifyRequest } from 'fastify';
import { SessionService } from '../../common/auth/session.service';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, unauthorizedError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { UsersRepository } from '../users/users.repository';

/** Chỉ tên trình duyệt và hệ điều hành: đủ để nhận ra máy của mình. */
function describe(userAgent: string | null): Pick<Device, 'browser' | 'os'> {
  if (!userAgent) return { browser: null, os: null };
  const { browser, os } = Bowser.parse(userAgent);
  return { browser: browser.name || null, os: os.name || null };
}

/** Nơi đang đăng nhập của chính người gọi. */
@Injectable()
export class DevicesService {
  constructor(
    private readonly sessions: SessionService,
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
  ) {}

  async list({ id }: CurrentUserData, request: FastifyRequest) {
    const currentId = await this.sessions.currentId(request);
    const rows = await this.users.listSessions(id);
    const devices = rows.map((row): Device => ({
      id: row.id,
      ...describe(row.userAgent),
      lastUsedAt: row.updatedAt.toISOString(),
      isCurrent: row.id === currentId,
    }));
    // Máy đang dùng đứng đầu.
    return ok(devices.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent)));
  }

  /** Không có `sessionId` thì đóng mọi phiên khác. Phiên của người khác coi như không tồn tại. */
  async endOthers(user: CurrentUserData, request: FastifyRequest, sessionId?: string) {
    const currentId = await this.sessions.currentId(request);
    if (!currentId) throw unauthorizedError();
    const count = await this.users.endOtherSessions(user.id, currentId, sessionId);
    if (count === 0) {
      if (!sessionId) return;
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Device not found', HttpStatus.NOT_FOUND);
    }
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'session.end',
      entity: 'user',
      entityId: user.id,
      ip: request.ip,
      meta: { count },
    });
  }
}
