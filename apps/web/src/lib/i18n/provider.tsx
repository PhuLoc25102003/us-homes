'use client';

import { useState, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { useLocale } from '../use-locale';
import { createI18n, type Locale, type Resources } from './config';

/** Nhận những chữ mọi trang đều dùng, của đúng một ngôn ngữ, từ server. */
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

/** Thêm chữ cho phần bên trong. Server Component dùng qua `AllTexts`. */
export function MoreTexts({ resources, children }: { resources: Resources; children: ReactNode }) {
  const { i18n } = useTranslation();
  const locale = useLocale();
  const [instance] = useState(() => {
    const shared = i18n.getResourceBundle(locale, 'translation') as Resources;
    return createI18n(locale, { ...shared, ...resources });
  });
  return <I18nextProvider i18n={instance}>{children}</I18nextProvider>;
}
