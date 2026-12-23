import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  AppLocale,
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginCodeInput,
  LoginInput,
  MfaCodeInput,
  PasskeyLoginInput,
  RegisterInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ok } from '../../common/base/pagination';
import { unauthorizedError } from '../../common/errors/app-error';
import { PasskeyAuthService } from '../../common/auth/passkey-auth.service';
import { AccountMailer } from '../../common/auth/account-mailer';
import { SessionService, type SessionResult } from '../../common/auth/session.service';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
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
    private readonly mail: AccountMailer,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** Email đã có hay chưa đều trả cùng kết quả, để không lộ email đã đăng ký. */
  async register(input: RegisterInput, ip: string) {
    await this.turnstile.assertHuman(input.turnstileToken, ip);
    await this.sessions.register(input, input.locale ?? 'en');
    return accepted();
  }

  async login(input: LoginInput, request: FastifyRequest) {
    return this.firstStep(await this.sessions.login(input, input.locale ?? 'en', request));
  }

  /** Email chưa có tài khoản vẫn trả như thường, và chủ hộp thư được mời đăng ký. */
  async sendLoginCode({ email, locale = 'en', turnstileToken }: ForgotPasswordInput, ip: string) {
    await this.turnstile.assertHuman(turnstileToken, ip);
    await this.sessions.sendLoginCode(email, locale);
    if (!(await this.users.isEmailTaken(email))) {
      this.mail.sendAccountMail('noAccount', email, locale, this.webUrl(locale, '/signup'));
    }
    return accepted();
  }

  async loginWithCode(input: LoginCodeInput, request: FastifyRequest) {
    return this.firstStep(await this.sessions.loginWithCode(input, request));
  }

  /** Tài khoản bật xác thực hai lớp thì chưa vào được: còn phải nhập mã trong ứng dụng. */
  private async firstStep({ userId, cookies }: SessionResult) {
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

  /** Báo cho chủ tài khoản: người chiếm được máy cũng có thể biết mật khẩu cũ. */
  async changePassword(user: CurrentUserData, input: ChangePasswordInput, request: FastifyRequest) {
    const cookies = await this.sessions.changePassword(input, request);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'password.change',
      entity: 'user',
      entityId: user.id,
      ip: request.ip,
    });
    const account = await this.users.findAccount(user.id);
    if (account) {
      const url = this.webUrl(input.locale, '/forgot-password');
      this.mail.sendAccountMail('passwordChanged', account.email, input.locale, url);
    }
    return cookies;
  }

  /** Cho người chỉ dùng Google hoặc Apple: chưa có mật khẩu cũ để hỏi. */
  async sendPasswordLink({ id }: CurrentUserData, locale: AppLocale) {
    const account = await this.users.findAccount(id);
    if (!account) throw unauthorizedError();
    await this.sessions.requestPasswordReset(account.email, locale);
  }

  private webUrl(locale: AppLocale, path: string): string {
    return webPageUrl(this.config.get('CORS_ORIGINS', { infer: true }), locale, path);
  }

  private async signedIn(userId: string | null) {
    const account = userId && (await this.users.findAccount(userId));
    if (!account) throw unauthorizedError();
    return toAuthUser(account);
  }
}
