import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppLocale } from '@homes/shared';
import { createTransport, type Transporter } from 'nodemailer';
import { AccountMailer, type AccountMail } from '../../common/auth/account-mailer';
import type { Env } from '../../config/env';
import { accountMail } from './account-mails';

const TIMEOUT_MS = 10_000;

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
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

  /**
   * Gửi ở nền: chờ mail sẽ làm request chậm hơn khi email có tài khoản, tức là để lộ điều đó.
   * Gửi hỏng thì ghi log, không ghi địa chỉ hay nội dung.
   */
  private send(mail: Mail): void {
    this.transport.sendMail({ from: this.from, ...mail }).catch((error: unknown) => {
      const { code, responseCode } = (error ?? {}) as { code?: unknown; responseCode?: unknown };
      this.logger.error(`Không gửi được mail: ${String(code)} ${String(responseCode ?? '')}`);
    });
  }

  onModuleDestroy(): void {
    this.transport.close();
  }
}
