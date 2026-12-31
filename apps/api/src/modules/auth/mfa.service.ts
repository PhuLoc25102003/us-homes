import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MfaCodeInput, MfaPasswordInput } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { needsMfa } from '../../common/auth/needs-mfa';
import { SessionService } from '../../common/auth/session.service';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { unauthorizedError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { UsersRepository } from '../users/users.repository';

type MfaAction = 'mfa.enable' | 'mfa.disable' | 'mfa.backup-codes.renew';

/** Bật, tắt xác thực hai lớp của chính mình. */
@Injectable()
export class MfaService {
  constructor(
    private readonly sessions: SessionService,
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async status({ id, role }: CurrentUserData) {
    const mfa = await this.users.findMfa(id);
    if (!mfa) throw unauthorizedError();
    return ok({ ...mfa, isRequired: needsMfa(role, this.config) });
  }

  async setUp(user: CurrentUserData, { password }: MfaPasswordInput, request: FastifyRequest) {
    await this.assertOwner(user, request);
    return ok(await this.sessions.setUpMfa(password, request));
  }

  async confirm(user: CurrentUserData, { code }: MfaCodeInput, request: FastifyRequest) {
    const cookies = await this.sessions.confirmMfa(code, request);
    await this.record(user, 'mfa.enable', request.ip);
    return cookies;
  }

  async disable(user: CurrentUserData, { password }: MfaPasswordInput, request: FastifyRequest) {
    await this.assertOwner(user, request);
    const cookies = await this.sessions.disableMfa(password, request);
    await this.record(user, 'mfa.disable', request.ip);
    return cookies;
  }

  async renewBackupCodes(
    user: CurrentUserData,
    { password }: MfaPasswordInput,
    request: FastifyRequest,
  ) {
    await this.assertOwner(user, request);
    const backupCodes = await this.sessions.renewBackupCodes(password, request);
    await this.record(user, 'mfa.backup-codes.renew', request.ip);
    return ok({ backupCodes });
  }

  /** Người chiếm được phiên không được đổi. Có mật khẩu thì Better Auth hỏi lại mật khẩu. */
  private async assertOwner({ id }: CurrentUserData, request: FastifyRequest) {
    const login = await this.users.findMfa(id);
    if (!login) throw unauthorizedError();
    if (!login.hasPassword) await this.sessions.assertRecentLogin(request);
  }

  private record({ id, brokerageId }: CurrentUserData, action: MfaAction, ip: string) {
    return this.audit.record({
      actorId: id,
      brokerageId,
      action,
      entity: 'user',
      entityId: id,
      ip,
    });
  }
}
