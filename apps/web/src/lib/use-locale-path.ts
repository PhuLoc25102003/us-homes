'use client';

import { useTranslation } from 'react-i18next';
import { DEFAULT_LOCALE, isLocale } from './i18n/config';
import { localePath } from './locale-path';

/** Hàm thêm tiền tố ngôn ngữ hiện tại vào đường dẫn nội bộ. */
export function useLocalePath() {
  const { i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  return (path: string) => localePath(locale, path);
}
