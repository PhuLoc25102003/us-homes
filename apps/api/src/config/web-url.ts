import type { AppLocale } from '@homes/shared';
import { parseCorsOrigins } from './env';

/** Địa chỉ một trang của web. Origin đầu tiên trong `CORS_ORIGINS` là web chính. */
export function webPageUrl(corsOrigins: string, locale: AppLocale, path: string): string {
  const origin = parseCorsOrigins(corsOrigins)[0] ?? '';
  return new URL(locale === 'en' ? path : `/${locale}${path}`, origin).href;
}
