import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type AppLocale,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors/app-error';
import { CLIENT_IP_HEADER, mailLocale, type BetterAuth } from './better-auth';

export const BETTER_AUTH = Symbol('BETTER_AUTH');

/** Kết quả kèm cookie cần gửi về trình duyệt bằng `applyCookies`. */
export interface SessionResult {
  userId: string;
  cookies: string[];
}

/** Chỉ đưa cho Better Auth những header nó cần. */
function headersOf(request: FastifyRequest): Headers {
  const { cookie, 'user-agent': userAgent } = request.headers;
  return new Headers({
    [CLIENT_IP_HEADER]: request.ip,
    ...(cookie ? { cookie } : {}),
    ...(userAgent ? { 'user-agent': userAgent } : {}),
  });
}

/** Mã lỗi của Better Auth. `instanceof` không dùng được vì gói này chỉ có bản ESM. */
function codeOf(error: unknown): string | null {
  if (!(error instanceof Error) || error.name !== 'APIError') return null;
  return (error as { body?: { code?: string } }).body?.code ?? '';
}

export function applyCookies(reply: FastifyReply, cookies: string[]): void {
  for (const cookie of cookies) void reply.header('set-cookie', cookie);
}

/** Cửa duy nhất để dùng Better Auth. Lỗi của thư viện được đổi thành `AppError`. */
@Injectable()
export class SessionService {
  constructor(@Inject(BETTER_AUTH) private readonly auth: BetterAuth) {}

  /** Người đang có phiên. Phiên gần hết hạn được gia hạn, nên trả kèm cookie mới. */
  async find(request: FastifyRequest): Promise<SessionResult | null> {
    const { response, headers } = await this.auth.api.getSession({
      headers: headersOf(request),
      returnHeaders: true,
    });
    return response && { userId: response.user.id, cookies: headers.getSetCookie() };
  }

  /** Email đã có tài khoản vẫn trả như thường và chủ hộp thư nhận mail báo, để không lộ ra ngoài. */
  async register({ email, password, displayName }: RegisterInput, locale: AppLocale) {
    await mailLocale.run(locale, () =>
      this.auth.api.signUpEmail({ body: { email, password, name: displayName } }),
    );
  }

  /** Đúng mật khẩu nhưng chưa xác minh email thì mail xác minh được gửi lại. */
  async login(
    { email, password }: LoginInput,
    locale: AppLocale,
    request: FastifyRequest,
  ): Promise<SessionResult> {
    try {
      const { response, headers } = await mailLocale.run(locale, () =>
        this.auth.api.signInEmail({
          body: { email, password },
          headers: headersOf(request),
          returnHeaders: true,
        }),
      );
      return { userId: response.user.id, cookies: headers.getSetCookie() };
    } catch (error) {
      const code = codeOf(error);
      if (code === null) throw error;
      if (code === 'EMAIL_NOT_VERIFIED') {
        throw new AppError(
          ERROR_CODES.EMAIL_NOT_VERIFIED,
          'Confirm your email first. We sent you a new link.',
          HttpStatus.FORBIDDEN,
        );
      }
      if (code === ERROR_CODES.ACCOUNT_LOCKED) {
        throw new AppError(
          ERROR_CODES.ACCOUNT_LOCKED,
          'This account is locked. Contact support.',
          HttpStatus.FORBIDDEN,
        );
      }
      throw new AppError(
        ERROR_CODES.INVALID_CREDENTIALS,
        'Incorrect email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }

  /** Mở phiên cho người đã được Google hoặc Apple xác thực. */
  async start(userId: string, request: FastifyRequest): Promise<SessionResult> {
    const { headers } = await this.auth.api.startSession({
      body: { userId },
      headers: headersOf(request),
      returnHeaders: true,
    });
    return { userId, cookies: headers.getSetCookie() };
  }

  async verifyEmail(token: string): Promise<void> {
    await this.useLink(() => this.auth.api.verifyEmail({ query: { token } }));
  }

  async requestPasswordReset(email: string, locale: AppLocale): Promise<void> {
    await mailLocale.run(locale, () => this.auth.api.requestPasswordReset({ body: { email } }));
  }

  /** Đổi mật khẩu và đăng xuất mọi thiết bị. */
  async resetPassword({ token, password }: ResetPasswordInput): Promise<void> {
    await this.useLink(() =>
      this.auth.api.resetPassword({ body: { token, newPassword: password } }),
    );
  }

  /** Trả cookie để xoá phiên ở trình duyệt. */
  async end(request: FastifyRequest): Promise<string[]> {
    const { headers } = await this.auth.api.signOut({
      headers: headersOf(request),
      returnHeaders: true,
    });
    return headers.getSetCookie();
  }

  async endAll(request: FastifyRequest): Promise<string[]> {
    await this.auth.api.revokeSessions({ headers: headersOf(request) });
    return this.end(request);
  }

  private async useLink(use: () => Promise<unknown>): Promise<void> {
    try {
      await use();
    } catch (error) {
      if (codeOf(error) === null) throw error;
      throw new AppError(
        ERROR_CODES.LINK_INVALID,
        'This link is invalid or has expired',
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
