import type { AppLocale } from '@homes/shared';
import { escapeHtml } from './account-mails';
import type { Mail } from './mail.service';

const CONTENT: Record<
  AppLocale,
  (brokerage: string) => { subject: string; body: string; button: string; note: string }
> = {
  en: (brokerage) => ({
    subject: `Join ${brokerage} on Homes`,
    body: `${brokerage} invited you to join their staff on Homes.`,
    button: 'See the invite',
    note: 'The link works once, for 7 days. Do not forward it. If you do not know this brokerage, ignore this email.',
  }),
  es: (brokerage) => ({
    subject: `Únete a ${brokerage} en Homes`,
    body: `${brokerage} te invitó a formar parte de su equipo en Homes.`,
    button: 'Ver la invitación',
    note: 'El enlace funciona una sola vez, durante 7 días. No lo reenvíes. Si no conoces esta agencia, ignora este correo.',
  }),
};

/** Tên công ty do quản trị hệ thống đặt, không phải chữ người dùng tự nhập. */
export function staffInviteMail(
  to: string,
  locale: AppLocale,
  brokerage: string,
  url: string,
): Mail {
  const { subject, body, button, note } = CONTENT[locale](brokerage);
  return {
    to,
    subject,
    text: `${body}\n\n${button}: ${url}\n\n${note}\n`,
    html: `<!doctype html><html lang="${locale}"><body style="font-family:sans-serif;line-height:1.5"><p>${escapeHtml(body)}</p><p><a href="${escapeHtml(url)}">${button}</a></p><p>${note}</p></body></html>`,
  };
}
