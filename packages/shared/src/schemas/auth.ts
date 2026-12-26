import { z } from 'zod';
import { vm } from '../validation';
import { turnstileTokenSchema } from './bot-check';

/** NIST 800-63B: ưu tiên độ dài, không ép ký tự đặc biệt. */
export const PASSWORD_MIN_LENGTH = 12;
/** Chặn mật khẩu quá dài để không tốn tài nguyên khi hash. */
export const PASSWORD_MAX_LENGTH = 128;

export const roleSchema = z.enum(['BUYER', 'AGENT', 'BROKER_ADMIN', 'ADMIN']);
export type Role = z.infer<typeof roleSchema>;

/** Vai trò phải bật xác thực hai lớp mới vào được khu làm việc. */
export const MFA_REQUIRED_ROLES: readonly Role[] = ['AGENT', 'BROKER_ADMIN', 'ADMIN'];

export const emailSchema = z
  .string(vm('required', { field: 'email' }))
  .trim()
  .toLowerCase()
  .max(254, vm('emailTooLong'))
  .pipe(z.email(vm('emailInvalid')));

export const newPasswordSchema = z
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

/** Ngôn ngữ của web, để viết mail và đưa người dùng về đúng trang. */
export const appLocaleSchema = z.enum(['en', 'es', 'zh', 'tl', 'vi', 'ar', 'fr', 'ko']);
export type AppLocale = z.infer<typeof appLocaleSchema>;

export const registerSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  displayName: displayNameSchema,
  locale: appLocaleSchema.optional(),
  turnstileToken: turnstileTokenSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema,
  locale: appLocaleSchema.optional(),
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Xin mail đặt lại mật khẩu, hoặc mail có mã đăng nhập. */
export const forgotPasswordSchema = z.object({
  email: emailSchema,
  locale: appLocaleSchema.optional(),
  turnstileToken: turnstileTokenSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/** Độ dài mã đăng nhập gửi qua mail. */
export const LOGIN_CODE_LENGTH = 6;
/** Dán từ mail hay kèm dấu cách. */
export const loginCodeSchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .max(20)
    .transform((code) => code.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/)),
});
export type LoginCodeInput = z.infer<typeof loginCodeSchema>;

/** Mã trong link gửi qua mail. */
export const linkTokenSchema = z.string().min(1).max(1_000);
export const verifyEmailSchema = z.object({ token: linkTokenSchema });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resetPasswordSchema = z.object({
  token: linkTokenSchema,
  password: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** Đổi mật khẩu khi đang đăng nhập. `locale` là ngôn ngữ của mail báo. */
export const changePasswordSchema = z.object({
  currentPassword: existingPasswordSchema,
  newPassword: newPasswordSchema,
  locale: appLocaleSchema.default('en'),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/** Xin link đặt mật khẩu gửi tới email của chính mình. */
export const passwordLinkSchema = z.object({ locale: appLocaleSchema.default('en') });
export type PasswordLinkInput = z.infer<typeof passwordLinkSchema>;

export const updateMeSchema = z.object({ displayName: displayNameSchema });
export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/** Ảnh lấy từ tài khoản Google. Agent đã trả lời khách thì mới thấy, và chỉ khi `isShared`. */
export const myPhotoSchema = z.object({ url: z.string().nullable(), isShared: z.boolean() });
export type MyPhoto = z.infer<typeof myPhotoSchema>;
export const myPhotoResponseSchema = z.object({ data: myPhotoSchema });
export const sharePhotoSchema = myPhotoSchema.pick({ isShared: true });
export type SharePhotoInput = z.infer<typeof sharePhotoSchema>;

/** Một nơi đang đăng nhập. Không có token hay IP. */
export const deviceSchema = z.object({
  id: z.string(),
  browser: z.string().nullable(),
  os: z.string().nullable(),
  /** Chỉ chính xác tới ngày: phiên được ghi lại mỗi ngày một lần. */
  lastUsedAt: z.string(),
  isCurrent: z.boolean(),
});
export type Device = z.infer<typeof deviceSchema>;
export const devicesResponseSchema = z.object({ data: z.array(deviceSchema) });

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  displayName: z.string(),
  role: roleSchema,
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const meResponseSchema = z.object({ data: z.object({ user: authUserSchema }) });

/** `user` trống khi tài khoản bật xác thực hai lớp: còn phải gửi mã tới `/auth/login/code`. */
export const loginResponseSchema = z.object({
  data: z.object({ user: authUserSchema.nullable(), needsCode: z.boolean() }),
});

/** Mã 6 số trong ứng dụng, hoặc một mã dự phòng dạng `aB3dE-fG4hI`. Bỏ khoảng trắng khi gõ. */
export const mfaCodeSchema = z.object({
  code: z
    .string(vm('required', { field: 'code' }))
    .max(40)
    .transform((value) => value.replace(/\s/g, ''))
    .pipe(
      z
        .string()
        .regex(/^(\d{6}|[A-Za-z0-9]{5}-[A-Za-z0-9]{5})$/, vm('required', { field: 'code' })),
    ),
});
export type MfaCodeInput = z.infer<typeof mfaCodeSchema>;

/** Mật khẩu hiện tại. Tài khoản chỉ dùng Google hoặc Apple thì không có. */
export const mfaPasswordSchema = z.object({ password: existingPasswordSchema.optional() });
export type MfaPasswordInput = z.infer<typeof mfaPasswordSchema>;

export const mfaStatusSchema = z.object({
  isEnabled: z.boolean(),
  /** Vai trò này phải bật thì mới vào được khu làm việc. */
  isRequired: z.boolean(),
  hasPassword: z.boolean(),
});
export type MfaStatus = z.infer<typeof mfaStatusSchema>;
export const mfaStatusResponseSchema = z.object({ data: mfaStatusSchema });

export const mfaSetupSchema = z.object({
  /** Địa chỉ `otpauth://` để vẽ mã QR, có khoá bí mật bên trong. */
  uri: z.string(),
  backupCodes: z.array(z.string()),
});
export type MfaSetup = z.infer<typeof mfaSetupSchema>;
export const mfaSetupResponseSchema = z.object({ data: mfaSetupSchema });
export const mfaBackupCodesResponseSchema = z.object({
  data: mfaSetupSchema.pick({ backupCodes: true }),
});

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

export const oauthStartQuerySchema = z.object({ locale: appLocaleSchema.default('en') });
export type OAuthStartQuery = z.infer<typeof oauthStartQuerySchema>;
