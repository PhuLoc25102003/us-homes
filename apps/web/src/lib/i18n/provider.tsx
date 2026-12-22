'use client';

import { useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createI18n, type Locale, type Resources } from './config';

/** Nhận bản dịch của đúng một ngôn ngữ từ server, không tải thêm ở client. */
export function I18nProvider({
  locale,
  resources,
  children,
}: {
  locale: Locale;
  resources: Resources;
  children: ReactNode;
}) {
  const [instance] = useState(() => createI18n(locale, resources));
  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
}
