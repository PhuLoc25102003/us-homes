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

/** Vài nhà mới nhất, mỗi nhà một ô cửa vòm đứng thành dãy. */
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
    <div className="@container">
      <ul className="window-row flex flex-col gap-14 lg:flex-row lg:gap-6">
        {homes.map((home) => (
          <li key={home.id} className="group/home min-w-0">
            <HomeItem home={home} openWidth={OPEN_WIDTHS[homes.length]} locale={locale} t={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Bề rộng của ô đang mở, theo số nhà. Ảnh luôn rộng đúng chừng này nên mở ô là thấy thêm, ảnh không co giãn. */
const OPEN_WIDTHS: Record<number, string> = {
  1: 'lg:w-[100cqw]',
  2: 'lg:w-[71cqw]',
  3: 'lg:w-[56cqw]',
};

function HomeItem({
  home,
  openWidth,
  locale,
  t,
}: {
  home: ListingCard;
  openWidth: string | undefined;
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
      <AppLink href={localePath(locale, routes.listing(home))} className="block outline-offset-8">
        <HomePhotoTransition id={home.id}>
          <div className="relative aspect-[4/5] overflow-hidden rounded-t-full bg-surface-muted sm:aspect-square lg:aspect-auto lg:h-[38rem]">
            {home.coverPhotoUrl ? (
              <div className={cn('absolute inset-0 mx-auto lg:-inset-x-[50cqw]', openWidth)}>
                <Image
                  src={home.coverPhotoUrl}
                  alt={t('listing.photoAlt', { address })}
                  fill
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <span className="absolute inset-0 grid place-items-center px-4 text-center text-text-muted">
                {t('listing.noPhoto')}
              </span>
            )}
            <span aria-hidden data-night className="absolute inset-0 bg-brand/40 opacity-0" />
          </div>
        </HomePhotoTransition>
        {/* Rộng cố định bằng ô khép: ô mở hay khép thì chữ vẫn không xuống dòng lại. */}
        <div className="mt-6 lg:w-[21cqw]">
          <p className="font-display text-h1 font-light lg:text-h2 xl:text-h1 tracking-tight text-balance break-words decoration-1 underline-offset-4 group-hover/home:underline">
            {home.addressLine}
          </p>
          <p className="mt-1 text-text-muted">{`${home.city}, ${home.state}`}</p>
          <p className="mt-4 text-h2 font-medium">{formatUsd(home.priceUsd)}</p>
          <p className="mt-1 text-text-muted">{specs.join(', ')}</p>
        </div>
      </AppLink>
    </article>
  );
}
