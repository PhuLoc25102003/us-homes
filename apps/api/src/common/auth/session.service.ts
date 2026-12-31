import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type AppLocale,
  type ChangePasswordInput,
  type LoginCodeInput,
  type LoginInput,
  type MfaSetup,
  type RegisterInput,
  type ResetPasswordInput,
} from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../errors/app-error';
import { CLIENT_IP_HEADER, mailLocale, type BetterAuth } from './better-auth';

export const BETTER_AUTH = Symbol('BETTER_AUTH');

/** Kết quả kèm cookie cần gửi về trình duyệt bằng `applyCookies`. */
export interface SessionResult {
  /** Trống khi còn phải nhập mã xác thực hai lớp: `cookies` lúc này chưa mở phiên. */
  userId: string | null;
  cookies: string[];
}

/** Chỉ đưa cho Better Auth những header nó cần. */
export function headersOf(request: FastifyRequest): Headers {
  const { cookie, 'user-agent': userAgent } = request.headers;
  return new Headers({
    [CLIENT_IP_HEADER]: request.ip,
    ...(cookie ? { cookie } : {}),
    ...(userAgent ? { 'user-agent': userAgent } : {}),
  });
}

const MFA_CODE = /^\d{6}$/;
const MFA_ERRORS: Record<string, () => AppError> = {
  INVALID_CODE: () => codeInvalid(),
  INVALID_BACKUP_CODE: () => codeInvalid(),
  INVALID_TWO_FACTOR_COOKIE: () => codeExpired(),
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: () => codeExpired(),
  ACCOUNT_TEMPORARILY_LOCKED: () =>
    new AppError(
      ERROR_CODES.TOO_MANY_REQUESTS,
      'Too many wrong codes. Please wait 15 minutes and try again.',
      HttpStatus.TOO_MANY_REQUESTS,
    ),
  INVALID_PASSWORD: () =>
    new AppError(ERROR_CODES.PASSWORD_INVALID, 'Incorrect password', HttpStatus.BAD_REQUEST),
  [ERROR_CODES.ACCOUNT_LOCKED]: () => accountLocked(),
};
const codeInvalid = () =>
  new AppError(ERROR_CODES.MFA_CODE_INVALID, 'This code is not right', HttpStatus.BAD_REQUEST);
const codeExpired = () =>
  new AppError(ERROR_CODES.MFA_EXPIRED, 'Please log in again', HttpStatus.BAD_REQUEST);
export const accountLocked = () =>
  new AppError(
    ERROR_CODES.ACCOUNT_LOCKED,
    'This account is locked. Contact support.',
    HttpStatus.FORBIDDEN,
  );

/** Với tài khoản không có mật khẩu để hỏi lại, phiên phải mới mở trong khoảng này. */
const RECENT_LOGIN_MS = 60 * 60_000;

/** Mã lỗi của Better Auth. `instanceof` không dùng được vì gói này chỉ có bản ESM. */
export function codeOf(error: unknown): string | null {
  if (!(error instanceof Error) || error.name !== 'APIError') return null;
  return (error as { body?: { code?: string } }).body?.code ?? '';
}

/** Tài khoản bật xác thực hai lớp thì Better Auth trả `twoFactorRedirect` thay cho người dùng. */
const signedInUser = (response: object): string | null =>
  'user' in response ? (response.user as { id: string }).id : null;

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
      return { userId: signedInUser(response), cookies: headers.getSetCookie() };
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
        throw accountLocked();
      }
      throw new AppError(
        ERROR_CODES.INVALID_CREDENTIALS,
        'Incorrect email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }
  }

  /** Gửi mã đăng nhập. Email không có tài khoản thì không gửi gì và cũng không báo lỗi. */
  async sendLoginCode(email: string, locale: AppLocale): Promise<void> {
    await mailLocale.run(locale, () =>
      this.auth.api.sendVerificationOTP({ body: { email, type: 'sign-in' } }),
    );
  }

  /**
   * Mã đúng tức là chủ hộp thư. Tài khoản chưa xác minh thì thư viện xác minh luôn, và bỏ mật khẩu
   * cũ vì có thể do người khác đặt trước bằng email này.
   */
  async loginWithCode(
    { email, code }: LoginCodeInput,
    request: FastifyRequest,
  ): Promise<SessionResult> {
    try {
      const { response, headers } = await this.auth.api.signInEmailOTP({
        body: { email, otp: code },
        headers: headersOf(request),
        returnHeaders: true,
      });
      return { userId: signedInUser(response), cookies: headers.getSetCookie() };
    } catch (error) {
      const reason = codeOf(error);
      if (reason === null) throw error;
      if (reason === ERROR_CODES.ACCOUNT_LOCKED) throw accountLocked();
      // Một lỗi cho mọi trường hợp: lỗi riêng sẽ lộ email nào có tài khoản.
      throw new AppError(
        ERROR_CODES.LOGIN_CODE_INVALID,
        'This code is wrong or has expired',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /** Bước hai của đăng nhập: mã trong ứng dụng hoặc mã dự phòng. */
  async finishLogin(code: string, request: FastifyRequest): Promise<SessionResult> {
    return this.useMfa(async () => {
      const input = { body: { code }, headers: headersOf(request), returnHeaders: true } as const;
      const { response, headers } = MFA_CODE.test(code)
        ? await this.auth.api.verifyTOTP(input)
        : await this.auth.api.verifyBackupCode(input);
      return { userId: response.user.id, cookies: headers.getSetCookie() };
    });
  }

  /** Tạo khoá mới. Chưa có hiệu lực cho tới khi `confirmMfa` nhận đúng một mã. */
  async setUpMfa(password: string | undefined, request: FastifyRequest): Promise<MfaSetup> {
    return this.useMfa(async () => {
      const setup = await this.auth.api.enableTwoFactor({
        body: { password, method: 'totp' },
        headers: headersOf(request),
      });
      if (setup.method !== 'totp') throw new Error('Better Auth không trả khoá TOTP');
      return { uri: setup.totpURI, backupCodes: setup.backupCodes };
    });
  }

  /** Trả cookie mới vì phiên hiện tại được cấp lại. */
  async confirmMfa(code: string, request: FastifyRequest): Promise<string[]> {
    return this.useMfa(async () => {
      const { headers } = await this.auth.api.verifyTOTP({
        body: { code },
        headers: headersOf(request),
        returnHeaders: true,
      });
      return headers.getSetCookie();
    });
  }

  async disableMfa(password: string | undefined, request: FastifyRequest): Promise<string[]> {
    return this.useMfa(async () => {
      const { headers } = await this.auth.api.disableTwoFactor({
        body: { password },
        headers: headersOf(request),
        returnHeaders: true,
      });
      return headers.getSetCookie();
    });
  }

  /** Mã dự phòng cũ hết dùng được. */
  async renewBackupCodes(password: string | undefined, request: FastifyRequest): Promise<string[]> {
    return this.useMfa(async () => {
      const { backupCodes } = await this.auth.api.generateBackupCodes({
        body: { password },
        headers: headersOf(request),
      });
      return backupCodes;
    });
  }

  /** Mở phiên cho người đã được Google hoặc Apple xác thực. */
  async start(userId: string, request: FastifyRequest): Promise<SessionResult> {
    const { response, headers } = await this.auth.api.startSession({
      body: { userId },
      headers: headersOf(request),
      returnHeaders: true,
    });
    return {
      userId: 'userId' in response ? userId : null,
      cookies: headers.getSetCookie(),
    };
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

  /** Đóng mọi phiên cũ và mở phiên mới cho trình duyệt này: trả cookie của phiên mới. */
  async changePassword(
    { currentPassword, newPassword }: ChangePasswordInput,
    request: FastifyRequest,
  ): Promise<string[]> {
    try {
      const { headers } = await this.auth.api.changePassword({
        body: { currentPassword, newPassword, revokeOtherSessions: true },
        headers: headersOf(request),
        returnHeaders: true,
      });
      return headers.getSetCookie();
    } catch (error) {
      const code = codeOf(error);
      if (code === null) throw error;
      if (code === 'INVALID_PASSWORD') {
        throw new AppError(
          ERROR_CODES.PASSWORD_INVALID,
          'Incorrect password',
          HttpStatus.BAD_REQUEST,
        );
      }
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'This account has no password yet. Ask for a link to set one.',
        HttpStatus.CONFLICT,
      );
    }
  }

  /** Phiên của trình duyệt đang gọi. */
  async currentId(request: FastifyRequest): Promise<string | null> {
    const session = await this.auth.api.getSession({ headers: headersOf(request) });
    return session?.session.id ?? null;
  }

  /** Thay cho việc hỏi lại mật khẩu ở tài khoản chỉ dùng Google hoặc Apple. */
  async assertRecentLogin(request: FastifyRequest): Promise<void> {
    const session = await this.auth.api.getSession({ headers: headersOf(request) });
    const at = session && new Date(session.session.createdAt).getTime();
    if (at && Date.now() - at < RECENT_LOGIN_MS) return;
    throw new AppError(
      ERROR_CODES.LOGIN_AGAIN,
      'Log out and log in again, then try once more',
      HttpStatus.FORBIDDEN,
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

  private async useMfa<T>(use: () => Promise<T>): Promise<T> {
    try {
      return await use();
    } catch (error) {
      const code = codeOf(error);
      if (code === null) throw error;
      throw (
        MFA_ERRORS[code]?.() ??
        new AppError(
          ERROR_CODES.CONFLICT,
          'This cannot be done with the current two-step login settings',
          HttpStatus.CONFLICT,
        )
      );
    }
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
