'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';

const LABEL: Record<Locale, string> = { en: 'English', es: 'Español' };

/**
 * Mỗi ngôn ngữ một URL riêng (hreflang), nên đây là link tới chính trang này ở ngôn ngữ còn lại.
 * Dùng thẻ `a` để tải lại cả trang: chuyển bằng `next/link` thì React dựng lại `<html>`, mất
 * `data-theme` mà `THEME_SCRIPT` đã đặt, và trang rơi về sáng hay tối theo máy.
 */
export function LocaleSwitcher() {
  const { i18n } = useTranslation();
  const pathname = usePathname();
  const current = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  const bare = pathname.replace(/^\/(en|es)(?=\/|$)/, '') || '/';
  return LOCALES.filter((locale) => locale !== current).map((locale) => (
    <Button key={locale} asChild variant="onBrand">
      <a
        href={localePath(locale, bare)}
        hrefLang={locale}
        lang={locale}
        // Bộ lọc và mã trong link nằm sau dấu hỏi. Đọc lúc bấm, để trang vẫn dựng tĩnh được.
        onClick={({ currentTarget }) => {
          currentTarget.search = window.location.search;
        }}
      >
        {LABEL[locale]}
      </a>
    </Button>
  ));
}
