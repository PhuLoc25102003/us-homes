import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AddPasskeyInput, MfaPasswordInput } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { AccountMailer } from '../../common/auth/account-mailer';
import { PasskeyAuthService } from '../../common/auth/passkey-auth.service';
import { SessionService } from '../../common/auth/session.service';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { unauthorizedError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { UsersRepository } from '../users/users.repository';

/** Thêm, xoá passkey của chính mình. */
@Injectable()
export class PasskeysService {
  constructor(
    private readonly passkeys: PasskeyAuthService,
    private readonly sessions: SessionService,
    private readonly users: UsersRepository,
    private readonly audit: AuditService,
    private readonly mail: AccountMailer,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(request: FastifyRequest) {
    return ok(await this.passkeys.list(request));
  }

  /** Passkey sống lâu hơn phiên, nên người chiếm được phiên không được tự thêm. */
  async start(user: CurrentUserData, { password }: MfaPasswordInput, request: FastifyRequest) {
    const login = await this.users.findMfa(user.id);
    if (!login) throw unauthorizedError();
    if (login.hasPassword) await this.passkeys.assertPassword(password ?? '', request);
    else await this.sessions.assertRecentLogin(request);
    const { options, cookies } = await this.passkeys.startAdding(request);
    return { body: ok(options), cookies };
  }

  async add(
    user: CurrentUserData,
    { credential, locale }: AddPasskeyInput,
    request: FastifyRequest,
  ) {
    const id = await this.passkeys.add(credential, request);
    await this.record(user, 'passkey.add', id, request.ip);
    const account = await this.users.findAccount(user.id);
    if (!account) return;
    const origins = this.config.get('CORS_ORIGINS', { infer: true });
    const url = webPageUrl(origins, locale, '/account/settings');
    this.mail.sendAccountMail('passkeyAdded', account.email, locale, url);
  }

  async remove(user: CurrentUserData, id: string, request: FastifyRequest) {
    await this.passkeys.remove(id, request);
    await this.record(user, 'passkey.remove', id, request.ip);
  }

  private record(
    { id: actorId, brokerageId }: CurrentUserData,
    action: 'passkey.add' | 'passkey.remove',
    entityId: string,
    ip: string,
  ) {
    return this.audit.record({ actorId, brokerageId, action, entity: 'passkey', entityId, ip });
  }
}
