import type { ListingCard } from '@homes/shared';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import { HomePhotoTransition } from './home-photo-transition';

interface Props {
  /** `null` khi không tải được. */
  homes: ListingCard[] | null;
  totalHomes: number | null;
  locale: Locale;
  t: Translate;
}

/** Một nhà lớn rồi các nhà nhỏ. Giá, địa chỉ, thông số luôn nằm ngay dưới ảnh. */
export function NewestHomes({ homes, totalHomes, locale, t }: Props) {
  return (
    <section aria-labelledby="newest" className="gutter py-16 lg:py-32">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 lg:mb-12">
        <h2 id="newest" className="font-display text-section font-light text-balance">
          {t('home.newest')}
        </h2>
        <AppLink
          href={localePath(locale, routes.homes)}
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-6"
        >
          {totalHomes ? t('home.seeAllCount', { count: totalHomes }) : t('home.seeAll')}
        </AppLink>
      </div>
      <Homes homes={homes} locale={locale} t={t} />
    </section>
  );
}

function Homes({ homes, locale, t }: Omit<Props, 'totalHomes'>) {
  if (!homes) {
    return <ErrorState title={t('search.errorTitle')} description={t('home.errorHint')} />;
  }
  if (homes.length === 0) {
    return <EmptyState title={t('home.emptyTitle')} description={t('home.emptyHint')} />;
  }
  return (
    <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:gap-y-16">
      {homes.map((home, index) => (
        <li key={home.id} className={cn(index === 0 && 'md:col-span-2')}>
          <HomeItem home={home} isLarge={index === 0} locale={locale} t={t} />
        </li>
      ))}
    </ul>
  );
}

function HomeItem({
  home,
  isLarge,
  locale,
  t,
}: {
  home: ListingCard;
  isLarge: boolean;
  locale: Locale;
  t: Translate;
}) {
  const address = `${home.addressLine}, ${home.city}, ${home.state}`;
  const specs = [
    t('listing.beds', { count: home.beds }),
    t('listing.baths', { count: home.baths }),
    ...(home.sqft ? [t('listing.sqft', { value: formatNumber(home.sqft) })] : []),
  ];
  return (
    <article>
      <AppLink href={localePath(locale, routes.listing(home))} className="group/home block">
        <HomePhotoTransition id={home.id}>
          <div
            className={cn(
              'unveil relative aspect-[3/2] overflow-hidden bg-surface-muted',
              isLarge && 'md:aspect-[2.05]',
            )}
          >
            {home.coverPhotoUrl ? (
              <Image
                src={home.coverPhotoUrl}
                alt={t('listing.photoAlt', { address })}
                fill
                sizes={
                  isLarge ? '(min-width: 1440px) 1312px, 100vw' : '(min-width: 768px) 50vw, 100vw'
                }
                className="object-cover transition-transform duration-700 group-hover/home:scale-[1.03]"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-text-muted">
                {t('listing.noPhoto')}
              </span>
            )}
          </div>
        </HomePhotoTransition>
        <p className="mt-5 text-price font-medium">{formatUsd(home.priceUsd)}</p>
        <p className="mt-2 text-text-muted underline-offset-4 group-hover/home:underline">
          {address}
        </p>
        <p className="text-text-muted">{specs.join(', ')}</p>
      </AppLink>
    </article>
  );
}
