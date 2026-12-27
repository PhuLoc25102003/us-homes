import { ChevronLeft } from 'lucide-react';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import { Fact } from '@/components/common/fact';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';
import type { Area } from '../queries';
import { serializeSearch } from '../search-params';
import { AreaPhotoTransition } from './area-photo-transition';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';
import { PhotoCredits } from './photo-credits';

/** Nội dung trang khu vực, dùng chung cho trang thành phố và trang ZIP. */
export function AreaHomes({ area, locale, t }: { area: Area; locale: Locale; t: Translate }) {
  const { city, state, zip, zips, listings, summary, others } = area;
  const place = zip ? { zip } : { state, city };
  const searchPath = localePath(locale, serializeSearch(routes.homes, place));
  const mapPath = localePath(locale, serializeSearch(routes.homes, { ...place, view: 'map' }));
  const photo = areaPhoto(summary ?? { city, state, photoUrl: null });

  const inZip = zips.find((item) => item.zip === zip)?.count;
  const total = Math.max((zip ? inZip : summary?.count) ?? 0, listings.length);
  // ZIP không có số liệu riêng: chỉ nói giá thấp nhất khi đã có đủ nhà trong tay.
  const lowest =
    zip && listings.length === total
      ? Math.min(...listings.map(({ priceUsd }) => priceUsd))
      : zip
        ? null
        : (summary?.minPriceUsd ?? null);
  const openHouses = listings.filter(({ nextOpenHouse }) => nextOpenHouse).length;

  return (
    <div data-full-bleed="below-header" className="pb-16 lg:pb-24">
      <header
        className={cn(
          'on-brand gutter',
          photo && 'grid items-center gap-x-20 lg:grid-cols-[1fr_minmax(0,30rem)]',
        )}
      >
        {photo ? (
          <AreaPhotoTransition area={{ state, city }}>
            <div className="relative mt-6 aspect-square w-56 overflow-hidden rounded-2xl sm:w-72 lg:order-last lg:my-12 lg:w-full">
              <Image
                src={photo.src}
                alt={t('listing.photoAlt', { address: area.cityPlace })}
                fill
                priority
                sizes="(min-width: 1024px) 30rem, 18rem"
                className="object-cover"
              />
            </div>
          </AreaPhotoTransition>
        ) : null}
        <div className="flex min-w-0 flex-col items-start gap-6 self-stretch pt-4 pb-10 lg:gap-8 lg:pt-8 lg:pb-14">
          <AppLink
            href={localePath(locale, zip ? routes.area(state, city) : routes.areas)}
            className="-ms-1 inline-flex min-h-11 items-center gap-1 text-brand-muted hover:text-brand-fg"
          >
            <ChevronLeft aria-hidden className="size-5" />
            {zip ? t('area.wholeCity', { place: area.cityPlace }) : t('area.allTitle')}
          </AppLink>
          <h1 className="font-display text-city font-light text-balance break-words lg:mt-auto">
            {t('area.title', { place: area.place })}
          </h1>
          {total > 0 ? (
            <>
              <dl className="flex w-full flex-wrap gap-x-10 gap-y-4 border-t border-brand-border pt-4">
                <Fact label={t('agents.homesLabel')}>{total}</Fact>
                {lowest === null ? null : <Fact label={t('area.from')}>{formatUsd(lowest)}</Fact>}
                {openHouses > 0 ? <Fact label={t('area.openHouses')}>{openHouses}</Fact> : null}
              </dl>
              <div className="flex flex-wrap gap-3 max-sm:*:w-full">
                <Button asChild variant="highlight">
                  <AppLink href={mapPath}>{t('area.map')}</AppLink>
                </Button>
                <Button asChild variant="onBrand">
                  <AppLink href={searchPath}>{t('area.filterHomes')}</AppLink>
                </Button>
              </div>
            </>
          ) : (
            <p className="text-brand-muted">{t('search.emptyHint')}</p>
          )}
          <PhotoCredits photos={[photo]} />
        </div>
      </header>

      <div className="gutter mt-10 flex flex-col gap-12 lg:mt-16 lg:gap-20">
        {listings.length > 0 ? (
          <div className="flex flex-col gap-6">
            <ListingGrid>
              {listings.map((home, index) => (
                <li key={home.id}>
                  <ListingCard listing={home} priority={index === 0} />
                </li>
              ))}
            </ListingGrid>
            {total > listings.length ? (
              <Button asChild variant="secondary" className="self-center">
                <AppLink href={searchPath}>{t('home.seeAllCount', { count: total })}</AppLink>
              </Button>
            ) : null}
          </div>
        ) : null}
        {!zip && zips.length > 0 ? (
          <nav aria-labelledby="area-zips" className="flex flex-col gap-4">
            <h2 id="area-zips" className="font-display text-h1 font-light text-balance">
              {t('area.zips')}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {zips.map((item) => (
                <li key={item.zip}>
                  <Button variant="secondary" asChild>
                    <AppLink href={localePath(locale, routes.area(state, city, item.zip))}>
                      {item.zip}
                      <span className="text-small text-text-muted">
                        {t('search.count', { count: item.count })}
                      </span>
                    </AppLink>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {others.length > 0 ? <OtherAreas areas={others} locale={locale} t={t} /> : null}
      </div>
    </div>
  );
}

function OtherAreas({ areas, locale, t }: { areas: Area['others']; locale: Locale; t: Translate }) {
  return (
    <nav aria-labelledby="other-areas" className="flex flex-col gap-4 lg:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h2 id="other-areas" className="font-display text-h1 font-light text-balance">
          {t('area.others')}
        </h2>
        <AppLink
          href={localePath(locale, routes.areas)}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          {t('area.showAll')}
        </AppLink>
      </div>
      <ul className="grid gap-4 sm:grid-cols-3">
        {areas.map((area) => {
          const photo = areaPhoto(area);
          return (
            <li key={routes.area(area.state, area.city)}>
              <AppLink
                href={localePath(locale, routes.area(area.state, area.city))}
                className="group/area flex items-center gap-4 sm:flex-col sm:items-stretch sm:gap-3"
              >
                <AreaPhotoTransition area={area}>
                  <span className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg bg-surface-muted sm:aspect-[3/2] sm:w-full">
                    {photo ? (
                      <Image
                        src={photo.src}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 33vw, 112px"
                        className="object-cover"
                      />
                    ) : null}
                  </span>
                </AreaPhotoTransition>
                <span className="min-w-0">
                  <span className="block font-display text-h1 font-light break-words underline-offset-4 group-hover/area:underline">
                    {area.city}
                  </span>
                  <span className="text-text-muted">
                    {t('home.areaHomes', {
                      count: area.count,
                      price: formatUsd(area.minPriceUsd),
                    })}
                  </span>
                </span>
              </AppLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
