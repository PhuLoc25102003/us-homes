import type { ListingDetail } from '@homes/shared';
import { SHEET } from '@/components/common/frame';
import { Button } from '@/components/ui/button';
import type { Translate } from '@/lib/i18n/server';
import { cn } from '@/lib/utils';

/** Mục lục của trang, đi theo khách khi đã cuộn qua form liên hệ. Chỉ ở màn có hai cột. */
export function HomeNav({ listing, t }: { listing: ListingDetail; t: Translate }) {
  const links = [
    { href: '#about-title', label: t('facts.navAbout'), isShown: listing.description !== '' },
    { href: '#facts-title', label: t('facts.title'), isShown: true },
    { href: '#rooms-title', label: t('rooms.title'), isShown: listing.rooms.length > 0 },
    { href: '#costs', label: t('facts.navCosts'), isShown: true },
    { href: '#location-title', label: t('location.title'), isShown: true },
  ].filter(({ isShown }) => isShown);
  return (
    <nav
      aria-labelledby="nav-title"
      className={cn(SHEET, 'sticky top-24 hidden sm:p-6 lg:block print:hidden')}
    >
      <h2 id="nav-title" className="text-small text-text-muted">
        {t('facts.nav')}
      </h2>
      <ul className="spy mt-2">
        {links.map(({ href, label }) => (
          <li key={href} className="border-b border-border">
            <a href={href} className="flex min-h-11 items-center hover:text-primary">
              {label}
            </a>
          </li>
        ))}
      </ul>
      <Button asChild variant="secondary" className="mt-5 w-full">
        <a href="#contact">{t('contact.title')}</a>
      </Button>
    </nav>
  );
}
