import { AsyncLocalStorage } from 'node:async_hooks';
import { Logger } from '@nestjs/common';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  LOGIN_CODE_LENGTH,
  type AppLocale,
  ERROR_CODES,
} from '@homes/shared';
import { z } from 'zod';
import { parseCorsOrigins, type Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { AccountMail, AccountMailer } from './account-mailer';
import { passwordHash } from './password-hash';
import type { TokenUserRepository } from './token-user.repository';

const DAY_SECONDS = 86_400;
const HOUR_SECONDS = 3_600;
const LOGIN_CODE_SECONDS = 600;
const SESSION_SECONDS = 30 * DAY_SECONDS;
/** IP do Fastify xác định theo `TRUSTED_PROXIES`, không lấy từ header mà khách tự gửi được. */
export const CLIENT_IP_HEADER = 'x-homes-client-ip';

/** Chỉ để nhận ra endpoint này trong hook, không có đường dẫn nào được mở ra ngoài. */
const START_SESSION_PATH = '/homes/start-session';
const EMAIL_CODE_LOGIN_PATH = '/sign-in/email-otp';
const PASSKEY_LOGIN_PATH = '/passkey/verify-authentication';

/** Ngôn ngữ của người đang gọi, để hàm gửi mail do Better Auth gọi lại biết viết tiếng gì. */
export const mailLocale = new AsyncLocalStorage<AppLocale>();

interface Dependencies {
  env: Pick<
    Env,
    | 'NODE_ENV'
    | 'AUTH_SECRET'
    | 'API_PUBLIC_URL'
    | 'CORS_ORIGINS'
    | 'SESSION_COOKIE_DOMAIN'
    | 'SESSION_COOKIE_SAME_SITE'
  >;
  prisma: PrismaService;
  users: TokenUserRepository;
  mail: AccountMailer;
}

/**
 * Better Auth chỉ được gọi từ code (`auth.api`), không gắn đường dẫn riêng của nó vào Fastify:
 * mọi route vẫn qua controller, nên giữ được chống bot, rate limit, dạng lỗi và OpenAPI của dự án.
 */
export async function createBetterAuth({ env, prisma, users, mail }: Dependencies) {
  // Gói này chỉ có bản ESM.
  const [
    { betterAuth },
    { prismaAdapter },
    { APIError, createAuthEndpoint },
    { setSessionCookie },
    { twoFactor },
    { emailOTP },
    { getAuthenticatorName, passkey },
  ] = await Promise.all([
    import('better-auth'),
    import('better-auth/adapters/prisma'),
    import('better-auth/api'),
    import('better-auth/cookies'),
    import('better-auth/plugins/two-factor'),
    import('better-auth/plugins/email-otp'),
    import('@better-auth/passkey'),
  ]);
  const logger = new Logger('BetterAuth');
  const mfa = twoFactor({
    // Tài khoản chỉ dùng Google hoặc Apple không có mật khẩu để hỏi.
    allowPasswordless: true,
    schema: { user: { fields: { twoFactorEnabled: 'mfaEnabled' } } },
  });
  const webOrigins = parseCorsOrigins(env.CORS_ORIGINS);
  const passkeys = passkey({
    // Passkey gắn với tên miền này: đổi tên miền của web thì passkey cũ hết dùng được.
    rpID: new URL(webOrigins[0] ?? env.API_PUBLIC_URL).hostname,
    rpName: 'Homes',
    origin: webOrigins,
    // Luôn đòi vân tay, khuôn mặt hoặc PIN: có máy và có người, nên không hỏi thêm mã hai lớp.
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    advanced: { webAuthnChallengeCookie: 'passkey' },
    registration: {
      afterVerification: ({ verification }) => ({
        name: getAuthenticatorName(verification.registrationInfo?.aaguid),
      }),
    },
  });
  const emailCodes = emailOTP({
    otpLength: LOGIN_CODE_LENGTH,
    expiresIn: LOGIN_CODE_SECONDS,
    allowedAttempts: 3,
    storeOTP: 'hashed',
    // Email lạ không tự thành tài khoản: đăng ký phải có tên và đồng ý điều khoản.
    disableSignUp: true,
    sendVerificationOTP: async ({ email, otp }) => {
      if (!(await users.isActiveEmail(email))) return;
      mail.sendLoginCode(email, mailLocale.getStore() ?? 'en', otp);
    },
  });
  const isSecure = env.NODE_ENV === 'production' || env.SESSION_COOKIE_SAME_SITE === 'none';

  const sendMail = async (kind: AccountMail, user: { id: string; email: string }, path: string) => {
    if ((await users.findStatus(user.id))?.deletedAt !== null) return;
    const locale = mailLocale.getStore() ?? 'en';
    const url = webPageUrl(env.CORS_ORIGINS, locale, path);
    mail.sendAccountMail(kind, user.email, locale, url);
  };

  return betterAuth({
    appName: 'Homes',
    baseURL: env.API_PUBLIC_URL,
    secret: env.AUTH_SECRET,
    trustedOrigins: webOrigins,
    database: prismaAdapter(prisma, { provider: 'postgresql', transaction: true }),
    user: { fields: { name: 'displayName' } },
    // `freshAge` tắt vì `PasskeysService` tự hỏi lại mật khẩu, hoặc xem phiên có mới không.
    session: { expiresIn: SESSION_SECONDS, updateAge: DAY_SECONDS, freshAge: 0 },
    verification: { storeIdentifier: 'hashed' },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      password: passwordHash,
      resetPasswordTokenExpiresIn: HOUR_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, token }) =>
        sendMail('resetPassword', user, `/reset-password?token=${encodeURIComponent(token)}`),
      // Mở được link trong mail tức là chủ hộp thư.
      onPasswordReset: ({ user }) => users.markEmailVerified(user.id),
      onExistingUserSignUp: ({ user }) => sendMail('accountExists', user, '/forgot-password'),
    },
    emailVerification: {
      expiresIn: DAY_SECONDS,
      sendOnSignUp: true,
      sendOnSignIn: true,
      sendVerificationEmail: ({ user, token }) =>
        sendMail('verifyEmail', user, `/verify-email?token=${encodeURIComponent(token)}`),
    },
    databaseHooks: {
      session: {
        create: {
          /** Chặn ở đây để mọi cách đăng nhập đều qua. Lúc này mật khẩu đã đúng. */
          before: async ({ userId }, context) => {
            const status = await users.findStatus(userId);
            if (!status || status.deletedAt) throw new APIError('UNAUTHORIZED');
            if (status.lockedAt) {
              throw new APIError('FORBIDDEN', { code: ERROR_CODES.ACCOUNT_LOCKED });
            }
            // Thư viện chỉ tự kiểm tra email khi đăng nhập bằng mật khẩu.
            if (context?.path === PASSKEY_LOGIN_PATH && !status.emailVerified) {
              throw new APIError('UNAUTHORIZED');
            }
          },
        },
      },
    },
    advanced: {
      cookiePrefix: 'homes',
      useSecureCookies: isSecure,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: isSecure,
        sameSite: env.SESSION_COOKIE_SAME_SITE,
        ...(env.SESSION_COOKIE_DOMAIN ? { domain: env.SESSION_COOKIE_DOMAIN } : {}),
      },
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
    },
    // Rate limit do throttler của dự án lo.
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    // Mức `info` và `warn` của thư viện ghi cả email.
    logger: { level: 'error', log: (_level, message) => logger.error(message) },
    plugins: [
      mfa,
      passkeys,
      emailCodes,
      {
        id: 'homes-session',
        endpoints: {
          /** Mở phiên cho người đã xác thực bằng cách khác (Google, Apple). Chỉ gọi được từ code. */
          startSession: createAuthEndpoint(
            START_SESSION_PATH,
            {
              method: 'POST',
              body: z.object({ userId: z.string() }),
              metadata: { SERVER_ONLY: true },
            },
            async (ctx) => {
              const { internalAdapter } = ctx.context;
              const user = await internalAdapter.findUserById(ctx.body.userId);
              const session = user && (await internalAdapter.createSession(user.id));
              if (!session) throw new APIError('UNAUTHORIZED');
              await setSessionCookie(ctx, { session, user });
              return ctx.json({ userId: user.id });
            },
          ),
        },
        // Thư viện chỉ hỏi mã hai lớp khi đăng nhập bằng mật khẩu. Dùng lại đúng bước đó cho
        // Google, Apple và mã gửi qua mail.
        hooks: {
          after: mfa.hooks.after.map(({ handler }) => ({
            matcher: ({ path }: { path?: string }) =>
              path === START_SESSION_PATH || path === EMAIL_CODE_LOGIN_PATH,
            handler,
          })),
        },
      },
    ],
  });
}

export type BetterAuth = Awaited<ReturnType<typeof createBetterAuth>>;
