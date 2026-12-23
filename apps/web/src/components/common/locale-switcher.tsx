'use client';

import { Check, ChevronDown, Globe } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { LOCALES, PREFIXED_LOCALES, type Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';

/** Tên viết bằng chính ngôn ngữ đó, để người không đọc được trang vẫn tìm thấy. */
const NAME: Record<Locale, string> = {
  en: 'English',
  es: 'Español',
  zh: '中文',
  tl: 'Tagalog',
  vi: 'Tiếng Việt',
  ar: 'العربية',
  ko: '한국어',
};
const PREFIX = new RegExp(`^/(${PREFIXED_LOCALES.join('|')})(?=/|$)`);

/**
 * Mỗi ngôn ngữ một URL riêng (hreflang), nên mỗi dòng là link tới chính trang này ở ngôn ngữ đó.
 * Dùng thẻ `a` để tải lại cả trang: chuyển bằng `next/link` thì React dựng lại `<html>`, mất
 * `data-theme` mà `THEME_SCRIPT` đã đặt.
 */
function LocaleLinks({ inMenu = false }: { inMenu?: boolean }) {
  const current = useLocale();
  const bare = usePathname().replace(PREFIX, '') || '/';
  return (
    <ul className={cn(inMenu && 'grid grid-cols-2 gap-x-3 px-4')}>
      {LOCALES.map((locale) => (
        <li key={locale}>
          <a
            href={localePath(locale, bare)}
            hrefLang={locale}
            lang={locale}
            aria-current={locale === current ? 'true' : undefined}
            // Bộ lọc và mã trong link nằm sau dấu hỏi. Đọc lúc bấm, để trang vẫn dựng tĩnh được.
            onClick={({ currentTarget }) => {
              currentTarget.search = window.location.search;
            }}
            className={cn(
              'flex min-h-11 items-center justify-between gap-3 rounded-md transition-colors aria-[current]:font-semibold',
              inMenu ? 'underline-offset-4 hover:underline' : 'px-3 hover:bg-surface-muted',
            )}
          >
            {NAME[locale]}
            {locale === current ? <Check aria-hidden className="size-4 shrink-0" /> : null}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Nút trên header mở danh sách ngôn ngữ. */
export function LocaleSwitcher() {
  const { t } = useTranslation();
  const name = NAME[useLocale()];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="onBrand" aria-label={t('nav.languageNow', { name })}>
          <Globe aria-hidden className="size-5" />
          {name}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={t('nav.language')} className="z-40 w-52 p-2">
        <LocaleLinks />
      </PopoverContent>
    </Popover>
  );
}

/** Trong menu điện thoại: mở ra tại chỗ, vì menu nằm trên mọi bảng nổi. Chạy được khi chưa có JS. */
export function LocaleMenu() {
  const { t } = useTranslation();
  const name = NAME[useLocale()];
  return (
    <details className="group/locale w-full">
      <summary
        aria-label={t('nav.languageNow', { name })}
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-4 font-medium [&::-webkit-details-marker]:hidden"
      >
        <Globe aria-hidden className="size-5" />
        {name}
        <ChevronDown
          aria-hidden
          className="size-4 transition-transform group-open/locale:rotate-180"
        />
      </summary>
      <LocaleLinks inMenu />
    </details>
  );
}
