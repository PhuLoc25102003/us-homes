import type { ListingCard } from '@homes/shared';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { cn, formatUsd } from '@/lib/utils';
import { HomePhotoTransition } from './home-photo-transition';
import { HomeSpecs } from './home-specs';
import { SaveButton } from './save-button';

interface Props {
  /** `null` khi không tải được. */
  homes: ListingCard[] | null;
  totalHomes: number | null;
  locale: Locale;
  t: Translate;
}

/** Vài nhà mới nhất: ảnh lớn bo góc, giá và thông số ngay dưới ảnh, không có khung. */
export function NewestHomes({ homes, totalHomes, locale, t }: Props) {
  return (
    <section aria-labelledby="newest" className="gutter">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="newest" className="font-display text-city font-light text-balance">
          {t('home.newest')}
        </h2>
        <AppLink
          href={localePath(locale, routes.homes)}
          className="inline-flex min-h-11 items-center font-medium underline underline-offset-6"
        >
          {totalHomes ? t('home.seeAllCount', { count: totalHomes }) : t('home.seeAll')}
        </AppLink>
      </div>
      <Homes homes={homes} locale={locale} t={t} />
    </section>
  );
}

const WIDE = 'lg:col-span-4';
const NARROW = 'lg:col-span-2';

/** Bề rộng từng ô trên lưới sáu cột, theo số nhà, để hàng nào cũng đầy. */
const LAYOUTS: Record<number, string[]> = {
  1: ['lg:col-span-6'],
  2: [WIDE, NARROW],
  3: [NARROW, NARROW, NARROW],
  4: [WIDE, NARROW, NARROW, WIDE],
  5: [WIDE, NARROW, NARROW, NARROW, NARROW],
};

function Homes({ homes, locale, t }: Omit<Props, 'totalHomes'>) {
  if (!homes) {
    return <ErrorState title={t('search.errorTitle')} description={t('home.errorHint')} />;
  }
  if (homes.length === 0) {
    return <EmptyState title={t('home.emptyTitle')} description={t('home.emptyHint')} />;
  }
  const layout = LAYOUTS[homes.length];
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-6 lg:gap-y-13">
      {homes.map((home, index) => (
        <li
          key={home.id}
          className={cn(
            'min-w-0',
            // Hai cột mà số nhà lẻ: căn đầu chiếm cả hàng.
            index === 0 && homes.length % 2 === 1 && 'sm:max-lg:col-span-2',
            layout?.[index],
          )}
        >
          {/* Năm nhà thì ba căn cuối là hàng nhỏ. */}
          <HomeItem home={home} isLead={homes.length < 5 || index < 2} locale={locale} t={t} />
        </li>
      ))}
    </ul>
  );
}

function HomeItem({
  home,
  isLead,
  locale,
  t,
}: {
  home: ListingCard;
  isLead: boolean;
  locale: Locale;
  t: Translate;
}) {
  const address = `${home.addressLine}, ${home.city}, ${home.state}`;
  return (
    <article className="group/home relative">
      <AppLink
        href={localePath(locale, routes.listing(home))}
        className="block rounded-xl outline-offset-4"
      >
        <HomePhotoTransition id={home.id}>
          <div
            className={cn(
              'relative aspect-[4/3] overflow-hidden rounded-xl bg-surface-muted',
              isLead && 'lg:aspect-auto lg:h-[clamp(23.75rem,39vw,36.25rem)]',
            )}
          >
            {home.coverPhotoUrl ? (
              <Image
                src={home.coverPhotoUrl}
                alt={t('listing.photoAlt', { address })}
                fill
                sizes={
                  isLead
                    ? '(min-width: 1024px) 60vw, 100vw'
                    : '(min-width: 1024px) 32vw, (min-width: 640px) 50vw, 100vw'
                }
                className="object-cover transition-transform duration-700 group-hover/home:scale-[1.03]"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center px-4 text-center text-text-muted">
                {t('listing.noPhoto')}
              </span>
            )}
          </div>
        </HomePhotoTransition>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-1">
          <p className="text-h2 font-bold tracking-tight">{formatUsd(home.priceUsd)}</p>
          <HomeSpecs home={home} />
        </div>
        <p className="mt-0.5 px-1 text-text-muted">{address}</p>
      </AppLink>
      <SaveButton listing={home} className="absolute end-3 top-3 border-transparent" />
    </article>
  );
}
