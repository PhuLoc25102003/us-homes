import type { AppLocale } from '@homes/shared';
import type { AccountMail } from '../../common/auth/account-mailer';
import type { Mail } from './mail.service';

type Content = { subject: string; body: string; button: string; note: string };

const CONTENT: Record<AppLocale, Record<AccountMail, Content>> = {
  en: {
    verifyEmail: {
      subject: 'Confirm your email',
      body: 'Confirm this email address to finish setting up your account.',
      button: 'Confirm email',
      note: 'The link works for 24 hours. If you did not create this account, do not open the link.',
    },
    resetPassword: {
      subject: 'Reset your password',
      body: 'Someone asked to reset the password for this account. Choose a new one here.',
      button: 'Choose a new password',
      note: 'The link works once, for 1 hour. If you did not ask for this, ignore this email and your password stays the same.',
    },
    accountExists: {
      subject: 'You already have an account',
      body: 'Someone tried to sign up with this email, but it already has an account. If that was you and you cannot log in, reset your password.',
      button: 'Reset password',
      note: 'If this was not you, ignore this email. Nothing has changed.',
    },
    mfaRemoved: {
      subject: 'Two-step login was removed from your account',
      body: 'Your brokerage removed two-step login from your account and logged you out on every device. Log in with your password, then set it up again with your phone.',
      button: 'Log in',
      note: 'If you did not ask for this, reset your password now and tell your brokerage.',
    },
  },
  es: {
    verifyEmail: {
      subject: 'Confirma tu correo',
      body: 'Confirma esta dirección de correo para terminar de crear tu cuenta.',
      button: 'Confirmar correo',
      note: 'El enlace funciona durante 24 horas. Si no creaste esta cuenta, no abras el enlace.',
    },
    resetPassword: {
      subject: 'Restablece tu contraseña',
      body: 'Alguien pidió restablecer la contraseña de esta cuenta. Elige una nueva aquí.',
      button: 'Elegir una contraseña nueva',
      note: 'El enlace funciona una sola vez, durante 1 hora. Si no lo pediste, ignora este correo y tu contraseña no cambiará.',
    },
    accountExists: {
      subject: 'Ya tienes una cuenta',
      body: 'Alguien intentó registrarse con este correo, pero ya tiene una cuenta. Si fuiste tú y no puedes entrar, restablece tu contraseña.',
      button: 'Restablecer contraseña',
      note: 'Si no fuiste tú, ignora este correo. No ha cambiado nada.',
    },
    mfaRemoved: {
      subject: 'Se quitó el acceso en dos pasos de tu cuenta',
      body: 'Tu agencia quitó el acceso en dos pasos de tu cuenta y cerró tu sesión en todos los dispositivos. Inicia sesión con tu contraseña y vuelve a configurarlo con tu teléfono.',
      button: 'Iniciar sesión',
      note: 'Si no lo pediste, restablece tu contraseña ahora y avisa a tu agencia.',
    },
  },
};

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Không đưa tên hay dữ liệu do người dùng nhập vào mail: ai cũng đăng ký được bằng email người khác. */
export function accountMail(kind: AccountMail, to: string, locale: AppLocale, url: string): Mail {
  const { subject, body, button, note } = CONTENT[locale][kind];
  return {
    to,
    subject,
    text: `${body}\n\n${button}: ${url}\n\n${note}\n`,
    html: `<!doctype html><html lang="${locale}"><body style="font-family:sans-serif;line-height:1.5"><p>${body}</p><p><a href="${escapeHtml(url)}">${button}</a></p><p>${note}</p></body></html>`,
  };
}
