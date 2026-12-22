import { DEFAULT_LOCALE, type Locale } from './i18n/config';

/** Tiếng Anh (mặc định) không có tiền tố, các ngôn ngữ khác là `/es/...`: mỗi ngôn ngữ một URL. */
export function localePath(locale: Locale, path: string): string {
  return locale === DEFAULT_LOCALE ? path : `/${locale}${path === '/' ? '' : path}`;
}
