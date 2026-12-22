'use client';

import { useTranslation } from 'react-i18next';
import { DEFAULT_LOCALE, isLocale } from './i18n/config';

/** Ngôn ngữ đang xem. */
export function useLocale() {
  const { i18n } = useTranslation();
  return isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
}
