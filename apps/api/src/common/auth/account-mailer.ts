import type { AppLocale } from '@homes/shared';

export type AccountMail =
  | 'verifyEmail'
  | 'resetPassword'
  | 'accountExists'
  | 'noAccount'
  | 'mfaRemoved'
  | 'passkeyAdded'
  | 'passwordChanged';

/** Phần đăng nhập chỉ biết cần gửi mail gì. `infrastructure/mail` lo nội dung và cách gửi. */
export abstract class AccountMailer {
  abstract sendAccountMail(kind: AccountMail, to: string, locale: AppLocale, url: string): void;
  abstract sendLoginCode(to: string, locale: AppLocale, code: string): void;
}
