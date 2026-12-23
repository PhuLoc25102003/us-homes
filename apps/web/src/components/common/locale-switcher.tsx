'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';

const LABEL: Record<Locale, string> = { en: 'English', es: 'Español' };

/** Mỗi ngôn ngữ một URL riêng (hreflang), nên đây là link tới chính trang này ở ngôn ngữ còn lại. */
export function LocaleSwitcher() {
  const { i18n } = useTranslation();
  const pathname = usePathname();
  const current = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  const bare = pathname.replace(/^\/(en|es)(?=\/|$)/, '') || '/';
  return LOCALES.filter((locale) => locale !== current).map((locale) => (
    <Button key={locale} asChild variant="onBrand">
      <AppLink href={localePath(locale, bare)} hrefLang={locale} lang={locale}>
        {LABEL[locale]}
      </AppLink>
    </Button>
  ));
}
