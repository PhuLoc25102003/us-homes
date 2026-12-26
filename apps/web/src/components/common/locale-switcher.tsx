'use client';

import { CN, EG, ES, FR, KR, PH, US, VN, type FlagComponent } from 'country-flag-icons/react/3x2';
import { Check, ChevronDown } from 'lucide-react';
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
  fr: 'Français',
  ko: '한국어',
};
/** Cờ chỉ giúp nhận ra nhanh. Một ngôn ngữ có thể thuộc nhiều nước, nên luôn đi kèm tên. */
const FLAG: Record<Locale, FlagComponent> = {
  en: US,
  es: ES,
  zh: CN,
  tl: PH,
  vi: VN,
  ar: EG,
  fr: FR,
  ko: KR,
};
const PREFIX = new RegExp(`^/(${PREFIXED_LOCALES.join('|')})(?=/|$)`);

/** Viền mảnh để cờ nền trắng không lẫn vào nền. Trình đọc màn hình bỏ qua cờ. */
function Flag({ locale }: { locale: Locale }) {
  const Icon = FLAG[locale];
  return (
    <span aria-hidden className="shrink-0 overflow-hidden rounded-sm border border-border">
      <Icon className="block h-4 w-6" />
    </span>
  );
}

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
            <span className="flex items-center gap-3">
              <Flag locale={locale} />
              {NAME[locale]}
            </span>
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
  const locale = useLocale();
  const name = NAME[locale];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="onBrand" aria-label={t('nav.languageNow', { name })}>
          <Flag locale={locale} />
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
  const locale = useLocale();
  const name = NAME[locale];
  return (
    <details className="group/locale fold w-full">
      <summary
        aria-label={t('nav.languageNow', { name })}
        className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-md px-4 font-medium [&::-webkit-details-marker]:hidden"
      >
        <Flag locale={locale} />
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
