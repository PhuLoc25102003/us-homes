import { z } from 'zod';
import { vm } from '../validation';
import { turnstileTokenSchema } from './bot-check';

/** NIST 800-63B: ưu tiên độ dài, không ép ký tự đặc biệt. */
export const PASSWORD_MIN_LENGTH = 12;
/** Chặn mật khẩu quá dài để không tốn tài nguyên khi hash. */
export const PASSWORD_MAX_LENGTH = 128;

export const roleSchema = z.enum(['BUYER', 'AGENT', 'BROKER_ADMIN', 'ADMIN']);
export type Role = z.infer<typeof roleSchema>;

/** Vai trò phải bật MFA khi đăng nhập (chưa làm, xem docs/07-progress.md). */
export const MFA_REQUIRED_ROLES: readonly Role[] = ['AGENT', 'BROKER_ADMIN', 'ADMIN'];

export const emailSchema = z
  .string(vm('required', { field: 'email' }))
  .trim()
  .toLowerCase()
  .max(254, vm('emailTooLong'))
  .pipe(z.email(vm('emailInvalid')));

const newPasswordSchema = z
  .string(vm('required', { field: 'password' }))
  .min(PASSWORD_MIN_LENGTH, vm('passwordTooShort', { min: PASSWORD_MIN_LENGTH }))
  .max(PASSWORD_MAX_LENGTH, vm('tooLong', { field: 'password', max: PASSWORD_MAX_LENGTH }));

/** Mật khẩu đã có: không áp độ dài tối thiểu, để đổi quy tắc sau này không khoá tài khoản cũ. */
const existingPasswordSchema = z
  .string(vm('required', { field: 'password' }))
  .min(1, vm('required', { field: 'password' }))
  .max(PASSWORD_MAX_LENGTH, vm('tooLong', { field: 'password', max: PASSWORD_MAX_LENGTH }));

export const displayNameSchema = z
  .string(vm('required', { field: 'displayName' }))
  .trim()
  .min(1, vm('required', { field: 'displayName' }))
  .max(100, vm('tooLong', { field: 'displayName', max: 100 }))
  .regex(/^\P{Cc}+$/u, vm('badChars', { field: 'displayName' }));

export const registerSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  displayName: displayNameSchema,
  turnstileToken: turnstileTokenSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema,
});
export type LoginInput = z.infer<typeof loginSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  role: roleSchema,
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const authSessionSchema = z.object({
  user: authUserSchema,
  accessToken: z.string(),
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const sessionResponseSchema = z.object({ data: authSessionSchema });
export const meResponseSchema = z.object({ data: z.object({ user: authUserSchema }) });

/** Nơi đăng nhập ngoài. Thứ tự này là thứ tự nút trên màn hình. */
export const oauthProviderSchema = z.enum(['google', 'apple']);
export type OAuthProvider = z.infer<typeof oauthProviderSchema>;

export const oauthProvidersResponseSchema = z.object({
  data: z.object({ providers: z.array(oauthProviderSchema) }),
});

/** Lý do đăng nhập ngoài không thành, API gửi về web qua `/login?error=`. */
export const oauthErrorSchema = z.enum([
  'cancelled',
  'failed',
  'email_in_use',
  'email_unverified',
  'locked',
]);
export type OAuthError = z.infer<typeof oauthErrorSchema>;

/** Ngôn ngữ của web, để đưa người dùng về đúng trang sau khi đăng nhập ngoài. */
export const oauthStartQuerySchema = z.object({ locale: z.enum(['en', 'es']).default('en') });
export type OAuthStartQuery = z.infer<typeof oauthStartQuerySchema>;
