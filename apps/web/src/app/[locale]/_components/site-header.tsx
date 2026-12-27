import { Globe } from 'lucide-react';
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

/** Luôn dính ở trên khi cuộn, cùng lề và chiều cao ở mọi trang để menu không nhảy chỗ. Trong khu làm việc của nhân viên thì sáng, thấp, bỏ menu của khách (`at-work`). Nằm đè lên ảnh khi trang mở đầu bằng ảnh bo góc (`data-full-bleed="inset"`; lề âm bằng đúng chiều cao header). */
export function SiteHeader({ locale, t, hasAreas }: Props) {
  const home = localePath(locale, routes.home);
  const links = [
    { href: localePath(locale, routes.homes), label: t('nav.buy') },
    { href: localePath(locale, routes.sell), label: t('nav.sell') },
    ...(hasAreas ? [{ href: localePath(locale, routes.areas), label: t('nav.areas') }] : []),
    { href: localePath(locale, routes.agents), label: t('nav.agents') },
  ];
  return (
    <header className="on-brand print:hidden sticky top-0 z-30 [view-transition-name:site-header] group-has-[[data-full-bleed=inset]]/body:-mb-17 lg:group-has-[[data-full-bleed=inset]]/body:-mb-19 group-has-[[data-full-bleed=inset]]/body:header-over-photo at-work:header-at-work">
      <div className="gutter max-lg:group-has-[[data-full-bleed=inset]]/body:px-7 flex items-center justify-between gap-4 py-3 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:py-4 at-work:px-4 at-work:py-2 lg:at-work:flex lg:at-work:px-6">
        <AppLink
          href={home}
          className="inline-flex min-h-11 items-center justify-self-start text-h2 font-bold tracking-tight"
        >
          {t('site.name')}
        </AppLink>
        <nav
          aria-label={t('nav.main')}
          className="hidden items-center gap-1 lg:flex at-work:hidden"
        >
          {links.map(({ href, label }) => (
            <Button key={href} asChild variant="onBrand">
              <AppLink href={href}>{label}</AppLink>
            </Button>
          ))}
        </nav>
        <div className="flex items-center gap-1 justify-self-end lg:-me-4">
          <div className="hidden items-center gap-1 lg:flex">
            {/* Khu làm việc có menu riêng ở cột bên, nên menu của khách gọn lại thành một đường ra. */}
            <Button asChild variant="onBrand" className="hidden at-work:inline-flex">
              <AppLink href={home}>
                <Globe aria-hidden className="size-5" />
                {t('nav.viewSite')}
              </AppLink>
            </Button>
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
            language={<LocaleMenu />}
            theme={<ThemeToggle withLabel />}
          />
        </div>
      </div>
    </header>
  );
}
