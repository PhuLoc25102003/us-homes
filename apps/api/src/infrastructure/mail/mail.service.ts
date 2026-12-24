import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppLocale } from '@homes/shared';
import { createTransport, type Transporter } from 'nodemailer';
import { AccountMailer, type AccountMail } from '../../common/auth/account-mailer';
import type { Env } from '../../config/env';
import { accountMail, loginCodeMail } from './account-mails';

const TIMEOUT_MS = 10_000;

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Khách bấm trả lời thì thư về đây thay vì `MAIL_FROM`. */
  replyTo?: { name: string; address: string };
  /** Link huỷ nhận một chạm, hộp thư gọi bằng POST (RFC 8058). */
  unsubscribeUrl?: string;
}

/** Mã lỗi của SMTP. Câu báo lỗi đầy đủ có địa chỉ người nhận nên không được ghi log. */
export function describeMailError(error: unknown): string {
  const { code, responseCode } = (error ?? {}) as { code?: unknown; responseCode?: unknown };
  return `${String(code)} ${String(responseCode ?? '')}`;
}

/** Gửi mail qua SMTP: Resend ở production, Mailpit ở máy local (http://localhost:8025). */
@Injectable()
export class MailService extends AccountMailer implements OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.from = config.get('MAIL_FROM', { infer: true });
    this.transport = createTransport({
      url: config.get('SMTP_URL', { infer: true }),
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  sendAccountMail(kind: AccountMail, to: string, locale: AppLocale, url: string): void {
    this.send(accountMail(kind, to, locale, url));
  }

  sendLoginCode(to: string, locale: AppLocale, code: string): void {
    this.send(loginCodeMail(to, locale, code));
  }

  /** Chờ gửi xong. Gửi hỏng thì ném lỗi, để nơi gọi thử lại sau. */
  async deliver({ unsubscribeUrl, ...mail }: Mail): Promise<void> {
    await this.transport.sendMail({
      from: this.from,
      ...mail,
      ...(unsubscribeUrl && {
        list: { unsubscribe: unsubscribeUrl },
        headers: { 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      }),
    });
  }

  /**
   * Gửi ở nền: chờ mail sẽ làm request chậm hơn khi email có tài khoản, tức là để lộ điều đó, và
   * bắt khách chờ máy chủ mail.
   * Gửi hỏng thì ghi log, không ghi địa chỉ hay nội dung.
   */
  send(mail: Mail): void {
    this.deliver(mail).catch((error: unknown) => {
      this.logger.error(`Không gửi được mail: ${describeMailError(error)}`);
    });
  }

  onModuleDestroy(): void {
    this.transport.close();
  }
}
