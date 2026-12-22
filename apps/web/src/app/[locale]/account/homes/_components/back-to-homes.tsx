import { ChevronLeft } from 'lucide-react';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export function BackToHomes({ locale, t }: { locale: Locale; t: Translate }) {
  return (
    <AppLink
      href={localePath(locale, routes.manageHomes)}
      className="-ml-1 inline-flex min-h-11 items-center gap-1 text-text-muted hover:text-text"
    >
      <ChevronLeft aria-hidden className="size-5" />
      {t('manage.back')}
    </AppLink>
  );
}
