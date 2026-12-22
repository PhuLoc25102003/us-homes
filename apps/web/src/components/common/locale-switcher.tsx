'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';

const LABEL: Record<Locale, string> = { en: 'English', es: 'Español' };

/** Mỗi ngôn ngữ một URL riêng (hreflang), nên đổi ngôn ngữ là đổi đường dẫn. */
export function LocaleSwitcher() {
  const { i18n } = useTranslation();
  const pathname = usePathname();
  const current = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  const bare = pathname.replace(/^\/(en|es)(?=\/|$)/, '') || '/';
  return (
    <nav aria-label="Language" className="flex gap-1">
      {LOCALES.map((locale) => (
        <AppLink
          key={locale}
          href={localePath(locale, bare)}
          hrefLang={locale}
          lang={locale}
          aria-current={locale === current ? 'true' : undefined}
          className="inline-flex min-h-11 items-center rounded-md px-3 text-small hover:bg-surface-muted aria-[current=true]:font-semibold"
        >
          {LABEL[locale]}
        </AppLink>
      ))}
    </nav>
  );
}
