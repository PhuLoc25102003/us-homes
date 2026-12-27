import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  displayNameSchema,
  emailSchema,
  ERROR_CODES,
  type OAuthError,
  type OAuthProvider,
  type OAuthStartQuery,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ok } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { SessionService, type SessionResult } from '../../common/auth/session.service';
import { OidcService, type OidcIdentity } from '../../infrastructure/oidc/oidc.service';
import { UsersRepository, type Account } from '../users/users.repository';
import type { OAuthFlow } from './oauth-flow-cookie';

const PROVIDERS: OAuthProvider[] = ['google', 'apple'];

/** Tham số nhà cung cấp gửi về, trong query (Google) hoặc form (Apple). */
export type CallbackParams = Record<string, unknown>;

type SignInResult = { account: Account } | { error: OAuthError };
export interface CallbackResult {
  /** Trang của web để đưa người dùng tới. */
  url: string;
  session?: SessionResult;
}

/** Apple chỉ gửi tên ở lần đầu, trong trường `user`, không nằm trong ID token. */
const appleUserSchema = z.object({
  name: z.object({ firstName: z.string().default(''), lastName: z.string().default('') }),
});

function appleName(user: unknown): string | null {
  if (typeof user !== 'string') return null;
  try {
    const parsed = appleUserSchema.safeParse(JSON.parse(user));
    return parsed.success ? `${parsed.data.name.firstName} ${parsed.data.name.lastName}` : null;
  } catch {
    return null;
  }
}

@Injectable()
export class OAuthService {
  private readonly logger = new Logger(OAuthService.name);
  private readonly apiUrl: string;
  private readonly corsOrigins: string;

  constructor(
    private readonly oidc: OidcService,
    private readonly users: UsersRepository,
    private readonly sessions: SessionService,
    config: ConfigService<Env, true>,
  ) {
    this.apiUrl = config.get('API_PUBLIC_URL', { infer: true });
    this.corsOrigins = config.get('CORS_ORIGINS', { infer: true });
  }

  providers() {
    return ok({ providers: PROVIDERS.filter((name) => this.oidc.provider(name)) });
  }

  async start(name: OAuthProvider, { locale }: OAuthStartQuery) {
    const provider = this.configured(name);
    const isFormPost = provider.usesFormPost;
    try {
      const { url, flow } = await this.oidc.start(name, provider, this.callbackUrl(name));
      return { url, isFormPost, flow: { ...flow, provider: name, locale } };
    } catch (error) {
      this.logFailure(name, error);
      return { url: this.loginUrl(locale, 'failed'), isFormPost, flow: null };
    }
  }

  async finish(
    name: OAuthProvider,
    params: CallbackParams,
    flow: OAuthFlow | null,
    request: FastifyRequest,
  ): Promise<CallbackResult> {
    const provider = this.configured(name);
    const locale = flow?.locale ?? 'en';
    if (flow?.provider !== name) return { url: this.loginUrl(locale, 'failed') };

    const callback = new URL(this.callbackUrl(name));
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string') callback.searchParams.set(key, value);
    }
    const reason = callback.searchParams.get('error');
    if (reason === 'access_denied' || reason === 'user_cancelled_authorize') {
      return { url: this.loginUrl(locale, 'cancelled') };
    }

    let identity: OidcIdentity;
    try {
      identity = await this.oidc.finish(name, provider, callback, flow);
    } catch (error) {
      this.logFailure(name, error);
      return { url: this.loginUrl(locale, 'failed') };
    }

    const fullName = identity.name ?? appleName(params.user);
    const result = await this.signIn(name, { ...identity, name: fullName });
    if ('error' in result) return { url: this.loginUrl(locale, result.error) };
    if (result.account.lockedAt) return { url: this.loginUrl(locale, 'locked') };
    // Ảnh đổi bên Google thì lần đăng nhập sau có ảnh mới. Apple không gửi ảnh, nên không xoá ảnh cũ.
    if (name === 'google') await this.users.savePhoto(result.account.id, identity.photoUrl);
    const session = await this.sessions.start(result.account.id, request);
    return {
      url: this.pageUrl(locale, session.userId ? '/account/saved' : '/two-factor'),
      session,
    };
  }

  /**
   * Email có tài khoản nhưng chưa xác minh thì không nối thẳng: người khác có thể đã đăng ký trước để
   * chờ chủ thật đăng nhập vào. Chủ thật nhận lại tài khoản, mật khẩu cũ bị xoá.
   */
  private async signIn(provider: OAuthProvider, identity: OidcIdentity): Promise<SignInResult> {
    const { subject, isEmailVerified } = identity;
    const known = await this.users.findByOAuth(provider, subject);
    if (known) return { account: known };

    const email = emailSchema.safeParse(identity.email).data;
    if (!email || !isEmailVerified) return { error: 'email_unverified' };

    const linked = await this.users.linkOAuthIfVerified(email, provider, subject);
    if (linked) return { account: linked };

    const displayName =
      displayNameSchema.safeParse(identity.name).data ?? email.slice(0, email.indexOf('@'));
    const claimed = await this.users.claimUnverified({ email, displayName }, provider, subject);
    if (claimed) return { account: claimed };
    const created = await this.users.createWithOAuth({ email, displayName }, provider, subject);
    return created ? { account: created } : { error: 'email_in_use' };
  }

  private configured(name: OAuthProvider) {
    const provider = this.oidc.provider(name);
    if (!provider) {
      throw new AppError(
        ERROR_CODES.NOT_FOUND,
        'This sign-in method is not available',
        HttpStatus.NOT_FOUND,
      );
    }
    return provider;
  }

  /** Không ghi tham số gọi về hay nội dung token. */
  private logFailure(provider: OAuthProvider, error: unknown) {
    // `error` là mã chuẩn OAuth, ví dụ `invalid_client` khi khoá trong `.env` sai.
    const { name, code, error: reason } = (error ?? {}) as Record<string, unknown>;
    const detail = [name, code, reason].filter((part) => typeof part === 'string').join(' ');
    this.logger.warn(`Đăng nhập ${provider} không thành: ${detail}`);
  }

  private callbackUrl(name: OAuthProvider) {
    return new URL(`/api/v1/auth/oauth/${name}/callback`, this.apiUrl).href;
  }

  private pageUrl(locale: OAuthStartQuery['locale'], path: string) {
    return webPageUrl(this.corsOrigins, locale, path);
  }

  private loginUrl(locale: OAuthStartQuery['locale'], error: OAuthError) {
    return this.pageUrl(locale, `/login?error=${error}`);
  }
}
