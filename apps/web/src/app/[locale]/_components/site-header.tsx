import { AppLink } from '@/components/common/app-link';
import { LocaleMenu, LocaleSwitcher } from '@/components/common/locale-switcher';
import { SiteMenu } from '@/components/common/site-menu';
import { ThemeToggle } from '@/components/common/theme-toggle';
import { Button } from '@/components/ui/button';
import { AuthNav } from '@/features/auth/components/auth-nav';
import { SignedIn } from '@/features/auth/components/signed-in';
import { NotificationBell } from '@/features/notifications/components/notification-bell';
import type { Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

interface Props {
  locale: Locale;
  t: (key: string) => string;
  /** Chỉ bán ở một thành phố thì trang khu vực không giúp được gì. */
  hasAreas: boolean;
}

/** Luôn dính ở trên khi cuộn. Nằm đè lên ảnh khi trang mở đầu bằng phần tràn viền (`data-full-bleed`), trừ khi giá trị là `below-header`, hoặc `wide` cho trang dùng hết bề ngang màn hình. */
export function SiteHeader({ locale, t, hasAreas }: Props) {
  const home = localePath(locale, routes.home);
  const links = [
    { href: localePath(locale, routes.homes), label: t('nav.buy') },
    { href: localePath(locale, routes.sell), label: t('nav.sell') },
    ...(hasAreas ? [{ href: localePath(locale, routes.areas), label: t('nav.areas') }] : []),
    { href: localePath(locale, routes.agents), label: t('nav.agents') },
  ];
  return (
    <header className="on-brand print:hidden sticky top-0 z-30 [view-transition-name:site-header] group-has-[[data-full-bleed=true]]/body:fixed group-has-[[data-full-bleed=true]]/body:inset-x-0 group-has-[[data-full-bleed=true]]/body:header-over-photo">
      <div className="gutter group-has-[[data-full-bleed=wide]]/body:px-4 lg:group-has-[[data-full-bleed=wide]]/body:px-6 flex items-center justify-between gap-4 py-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:py-4">
        <AppLink
          href={home}
          className="inline-flex min-h-11 items-center justify-self-start text-h2 font-bold tracking-tight"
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
        <div className="flex items-center gap-1 justify-self-end lg:-me-4">
          <div className="hidden items-center gap-1 lg:flex">
            <ThemeToggle />
            <LocaleSwitcher />
          </div>
          <SignedIn>
            <NotificationBell />
          </SignedIn>
          <div className="hidden items-center gap-1 lg:flex">
            <AuthNav />
          </div>
          <SiteMenu
            links={links}
            title={t('site.name')}
            account={<AuthNav inMenu />}
            settings={
              <>
                <ThemeToggle withLabel />
                <LocaleMenu />
              </>
            }
          />
        </div>
      </div>
    </header>
  );
}
