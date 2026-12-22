import type { AppLocale } from '@homes/shared';

export type AccountMail =
  'verifyEmail' | 'resetPassword' | 'accountExists' | 'mfaRemoved' | 'passkeyAdded';

/** Phần đăng nhập chỉ biết cần gửi mail gì. `infrastructure/mail` lo nội dung và cách gửi. */
export abstract class AccountMailer {
  abstract sendAccountMail(kind: AccountMail, to: string, locale: AppLocale, url: string): void;
}
