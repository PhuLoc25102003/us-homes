import Link from 'next/link';
import { LocaleSwitcher } from '@/components/common/locale-switcher';
import { Button } from '@/components/ui/button';
import { AuthNav } from '@/features/auth/components/auth-nav';
import type { Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

interface Props {
  locale: Locale;
  t: (key: string) => string;
}

export function SiteHeader({ locale, t }: Props) {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link
          href={localePath(locale, routes.home)}
          className="inline-flex min-h-11 items-center text-h3 font-semibold"
        >
          {t('site.name')}
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          <Button asChild variant="ghost">
            <Link href={localePath(locale, routes.homes)}>{t('nav.search')}</Link>
          </Button>
          <AuthNav />
          <LocaleSwitcher />
        </nav>
      </div>
    </header>
  );
}
