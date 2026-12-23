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
    noAccount: {
      subject: 'There is no account for this email',
      body: 'Someone tried to log in with this email, but it has no account yet. If that was you, sign up here, or log in with the email you used before.',
      button: 'Sign up',
      note: 'If this was not you, ignore this email.',
    },
    mfaRemoved: {
      subject: 'Two-step login was removed from your account',
      body: 'Your brokerage removed two-step login from your account and logged you out on every device. Log in with your password, then set it up again with your phone.',
      button: 'Log in',
      note: 'If you did not ask for this, reset your password now and tell your brokerage.',
    },
    passkeyAdded: {
      subject: 'A passkey was added to your account',
      body: 'Someone added a passkey to your account. It lets them log in with a fingerprint, face or device PIN instead of your password.',
      button: 'See your passkeys',
      note: 'If this was you, there is nothing to do. If it was not, remove the passkey and reset your password now.',
    },
    passwordChanged: {
      subject: 'Your password was changed',
      body: 'The password of your account was changed, and every other device was logged out.',
      button: 'Reset password',
      note: 'If this was you, there is nothing to do. If it was not, reset your password now.',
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
    noAccount: {
      subject: 'No hay una cuenta con este correo',
      body: 'Alguien intentó entrar con este correo, pero todavía no tiene cuenta. Si fuiste tú, crea una aquí o entra con el correo que usaste antes.',
      button: 'Crear cuenta',
      note: 'Si no fuiste tú, ignora este correo.',
    },
    mfaRemoved: {
      subject: 'Se quitó el acceso en dos pasos de tu cuenta',
      body: 'Tu agencia quitó el acceso en dos pasos de tu cuenta y cerró tu sesión en todos los dispositivos. Inicia sesión con tu contraseña y vuelve a configurarlo con tu teléfono.',
      button: 'Iniciar sesión',
      note: 'Si no lo pediste, restablece tu contraseña ahora y avisa a tu agencia.',
    },
    passkeyAdded: {
      subject: 'Se agregó una llave de acceso a tu cuenta',
      body: 'Alguien agregó una llave de acceso a tu cuenta. Permite entrar con la huella, la cara o el PIN del dispositivo en lugar de la contraseña.',
      button: 'Ver tus llaves de acceso',
      note: 'Si fuiste tú, no tienes que hacer nada. Si no, quita la llave de acceso y restablece tu contraseña ahora.',
    },
    passwordChanged: {
      subject: 'Se cambió tu contraseña',
      body: 'Se cambió la contraseña de tu cuenta y se cerró la sesión en los demás dispositivos.',
      button: 'Restablecer contraseña',
      note: 'Si fuiste tú, no tienes que hacer nada. Si no, restablece tu contraseña ahora.',
    },
  },
};

const LOGIN_CODE: Record<AppLocale, Omit<Content, 'button'>> = {
  en: {
    subject: 'Your login code',
    body: 'Enter this code to log in:',
    note: 'The code works once, for 10 minutes. We never ask for it by phone or message. If you did not try to log in, ignore this email.',
  },
  es: {
    subject: 'Tu código de acceso',
    body: 'Escribe este código para iniciar sesión:',
    note: 'El código funciona una sola vez, durante 10 minutos. Nunca lo pedimos por teléfono ni por mensaje. Si no intentaste entrar, ignora este correo.',
  },
};

/** Không đưa mã lên tiêu đề: tiêu đề hiện cả khi điện thoại đang khoá. */
export function loginCodeMail(to: string, locale: AppLocale, code: string): Mail {
  const { subject, body, note } = LOGIN_CODE[locale];
  return {
    to,
    subject,
    text: `${body}\n\n${code}\n\n${note}\n`,
    html: `<!doctype html><html lang="${locale}"><body style="font-family:sans-serif;line-height:1.5"><p>${body}</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>${note}</p></body></html>`,
  };
}

export const escapeHtml = (value: string) =>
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
