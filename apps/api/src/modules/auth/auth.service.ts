import { Injectable } from '@nestjs/common';
import type {
  ForgotPasswordInput,
  LoginInput,
  MfaCodeInput,
  PasskeyLoginInput,
  RegisterInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ok } from '../../common/base/pagination';
import { unauthorizedError } from '../../common/errors/app-error';
import { PasskeyAuthService } from '../../common/auth/passkey-auth.service';
import { SessionService } from '../../common/auth/session.service';
import { TurnstileService } from '../../infrastructure/turnstile/turnstile.service';
import { toAuthUser, UsersRepository } from '../users/users.repository';

const accepted = () => ok({ status: 'accepted' as const });

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionService,
    private readonly passkeys: PasskeyAuthService,
    private readonly turnstile: TurnstileService,
  ) {}

  /** Email đã có hay chưa đều trả cùng kết quả, để không lộ email đã đăng ký. */
  async register(input: RegisterInput, ip: string) {
    await this.turnstile.assertHuman(input.turnstileToken, ip);
    await this.sessions.register(input, input.locale ?? 'en');
    return accepted();
  }

  async login(input: LoginInput, request: FastifyRequest) {
    const { userId, cookies } = await this.sessions.login(input, input.locale ?? 'en', request);
    if (!userId) return { body: ok({ user: null, needsCode: true }), cookies };
    return { body: ok({ user: await this.signedIn(userId), needsCode: false }), cookies };
  }

  async finishLogin({ code }: MfaCodeInput, request: FastifyRequest) {
    const { userId, cookies } = await this.sessions.finishLogin(code, request);
    return { body: ok({ user: await this.signedIn(userId) }), cookies };
  }

  async startPasskeyLogin() {
    const { options, cookies } = await this.passkeys.startLogin();
    return { body: ok(options), cookies };
  }

  /** Passkey đã là hai lớp (có máy, và vân tay hoặc PIN) nên không hỏi thêm mã. */
  async loginWithPasskey({ credential }: PasskeyLoginInput, request: FastifyRequest) {
    const { userId, cookies } = await this.passkeys.login(credential, request);
    return { body: ok({ user: await this.signedIn(userId) }), cookies };
  }

  async forgotPassword({ email, locale = 'en', turnstileToken }: ForgotPasswordInput, ip: string) {
    await this.turnstile.assertHuman(turnstileToken, ip);
    await this.sessions.requestPasswordReset(email, locale);
    return accepted();
  }

  private async signedIn(userId: string | null) {
    const account = userId && (await this.users.findAccount(userId));
    if (!account) throw unauthorizedError();
    return toAuthUser(account);
  }
}
