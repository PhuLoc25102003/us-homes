import 'server-only';
import type { Metadata } from 'next';
import { env } from '@/env';
import { DEFAULT_LOCALE, LOCALES, type Locale } from './i18n/config';
import { localePath } from './locale-path';

export const absoluteUrl = (locale: Locale, path: string) =>
  new URL(localePath(locale, path), env.SITE_URL).toString();

/** canonical riêng cho từng ngôn ngữ và hreflang qua lại giữa các bản dịch. */
export function alternatesFor(locale: Locale, path: string): Metadata['alternates'] {
  return {
    canonical: absoluteUrl(locale, path),
    languages: {
      ...Object.fromEntries(LOCALES.map((item) => [item, absoluteUrl(item, path)])),
      'x-default': absoluteUrl(DEFAULT_LOCALE, path),
    },
  };
}
