import type { AppLocale } from '@homes/shared';
import { escapeHtml } from './account-mails';
import { mailHtml } from './mail-html';
import type { Mail } from './mail.service';

const UNSUBSCRIBE: Record<AppLocale, string> = {
  en: 'Stop these emails',
  es: 'Dejar de recibir estos correos',
  zh: '停止接收这些邮件',
  tl: 'Itigil ang mga email na ito',
  vi: 'Ngừng nhận các email này',
  ar: 'إيقاف هذه الرسائل',
  fr: 'Arrêter ces e-mails',
  ko: '이 이메일 받지 않기',
};

export interface DigestFooter {
  postalAddress: string;
  unsubscribePageUrl: string;
  unsubscribeUrl: string;
}

/** Mail gộp tin mỗi ngày. CAN-SPAM buộc có địa chỉ bưu điện và cách huỷ nhận. */
export function digestMail({
  to,
  locale,
  subject,
  intro,
  rows,
  reason,
  footer: { postalAddress, unsubscribePageUrl, unsubscribeUrl },
}: {
  to: string;
  locale: AppLocale;
  subject: string;
  intro: string;
  rows: { name: string; detail: string; url: string }[];
  /** Vì sao người này nhận được mail. */
  reason: string;
  footer: DigestFooter;
}): Mail {
  const unsubscribe = UNSUBSCRIBE[locale];
  const items = rows.map(
    ({ name, detail, url }) =>
      `<li><a href="${escapeHtml(url)}">${escapeHtml(name)}</a>: ${escapeHtml(detail)}</li>`,
  );
  return {
    to,
    subject,
    text: [
      intro,
      rows.map(({ name, detail, url }) => `- ${name}: ${detail}\n  ${url}`).join('\n'),
      reason,
      `${unsubscribe}: ${unsubscribePageUrl}`,
      `${postalAddress}\n`,
    ].join('\n\n'),
    html: mailHtml(
      locale,
      `<p>${intro}</p><ul>${items.join('')}</ul><p>${reason} <a href="${escapeHtml(unsubscribePageUrl)}">${unsubscribe}</a></p><p>${escapeHtml(postalAddress)}</p>`,
    ),
    unsubscribeUrl,
  };
}
