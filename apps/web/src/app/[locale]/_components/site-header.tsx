import { AppLink } from '@/components/common/app-link';
import { LocaleSwitcher } from '@/components/common/locale-switcher';
import { SiteMenu } from '@/components/common/site-menu';
import { Button } from '@/components/ui/button';
import { AuthNav } from '@/features/auth/components/auth-nav';
import type { Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

interface Props {
  locale: Locale;
  t: (key: string) => string;
}

/** Nằm đè lên ảnh khi trang mở đầu bằng phần tràn viền (`data-full-bleed`), trừ khi giá trị là `below-header`. */
export function SiteHeader({ locale, t }: Props) {
  const home = localePath(locale, routes.home);
  const links = [
    { href: localePath(locale, routes.homes), label: t('nav.buy') },
    { href: localePath(locale, routes.sell), label: t('nav.sell') },
    { href: `${home}#areas`, label: t('nav.areas') },
    { href: localePath(locale, routes.agents), label: t('nav.agents') },
  ];
  return (
    <header className="on-brand relative z-10 group-has-[[data-full-bleed=true]]/body:absolute group-has-[[data-full-bleed=true]]/body:inset-x-0 group-has-[[data-full-bleed=true]]/body:bg-transparent">
      <div className="gutter flex items-center justify-between gap-4 py-3 lg:py-6">
        <AppLink
          href={home}
          className="inline-flex min-h-11 items-center text-h2 font-bold tracking-tight"
        >
          {t('site.name')}
        </AppLink>
        <nav aria-label={t('nav.main')} className="hidden items-center gap-1 lg:flex">
          {links.map(({ href, label }) => (
            <Button key={href} asChild variant="onBrand">
              <AppLink href={href}>{label}</AppLink>
            </Button>
          ))}
        </nav>
        <div className="-mr-4 hidden items-center gap-1 lg:flex">
          <LocaleSwitcher />
          <AuthNav />
        </div>
        <SiteMenu links={links}>
          <LocaleSwitcher />
          <AuthNav />
        </SiteMenu>
      </div>
    </header>
  );
}
