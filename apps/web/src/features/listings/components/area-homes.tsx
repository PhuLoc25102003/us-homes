import { ChevronLeft } from 'lucide-react';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { formatUsd } from '@/lib/utils';
import { areaPhoto, photoPosition } from '../area-photos';
import type { Area } from '../queries';
import { serializeSearch } from '../search-params';
import { AreaPhotoTransition } from './area-photo-transition';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';
import { PhotoCredits } from './photo-credits';
import { PhotoUnderlay } from './photo-underlay';
import { Stage, STAGE_SIZES, StageFact } from './stage';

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
    <div data-full-bleed="inset" className="pb-16 lg:pb-24">
      <Stage
        className={photo ? 'min-h-[30rem] lg:min-h-[clamp(32rem,min(46vw,100svh-8rem),44rem)]' : ''}
        photo={
          photo ? (
            <AreaPhotoTransition area={{ state, city }}>
              <div className="absolute inset-0 overflow-hidden rounded-2xl bg-brand">
                <PhotoUnderlay
                  of="area"
                  id={routes.area(state, city)}
                  position={photoPosition(photo).objectPosition}
                />
                <Image
                  src={photo.src}
                  alt={t('listing.photoAlt', { address: area.cityPlace })}
                  fill
                  priority
                  fetchPriority="high"
                  sizes={STAGE_SIZES}
                  style={photoPosition(photo)}
                  className="object-cover"
                />
              </div>
            </AreaPhotoTransition>
          ) : null
        }
        bar={
          total > 0 ? (
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-10">
              <dl className="grid grid-cols-[1fr_auto_1fr] gap-x-5 text-text sm:flex sm:justify-between sm:gap-x-10 sm:whitespace-nowrap">
                <StageFact label={t('agents.homesLabel')}>{total}</StageFact>
                {lowest === null ? null : (
                  <StageFact label={t('area.from')}>{formatUsd(lowest)}</StageFact>
                )}
                {openHouses > 0 ? (
                  <StageFact label={t('area.openHouses')}>{openHouses}</StageFact>
                ) : null}
              </dl>
              <div className="flex gap-2 max-lg:*:flex-1 max-sm:flex-col-reverse">
                <Button asChild variant="ghost" className="lg:min-h-15">
                  <AppLink href={searchPath}>{t('area.filterHomes')}</AppLink>
                </Button>
                <Button asChild className="px-6 font-semibold lg:min-h-15">
                  <AppLink href={mapPath}>{t('area.map')}</AppLink>
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        <div className="max-lg:px-5 lg:-mx-2 lg:gutter">
          <AppLink
            href={localePath(locale, zip ? routes.area(state, city) : routes.areas)}
            className="-ms-1 inline-flex min-h-11 items-center gap-1 hover:underline hover:underline-offset-4"
          >
            <ChevronLeft aria-hidden className="size-5" />
            {zip ? t('area.wholeCity', { place: area.cityPlace }) : t('area.allTitle')}
          </AppLink>
        </div>
        <h1 className="mt-3 px-5 text-center font-display text-section font-light text-balance break-words lg:mt-2 lg:px-24">
          {t('area.title', { place: area.place })}
        </h1>
        {total > 0 ? null : <p className="mt-4 px-5 text-center">{t('search.emptyHint')}</p>}
      </Stage>
      <PhotoCredits photos={[photo]} className="gutter pt-4 text-text-muted" />

      <div className="gutter mt-12 flex flex-col gap-12 lg:mt-16 lg:gap-20">
        {listings.length > 0 ? (
          <div className="flex flex-col gap-6">
            <ListingGrid>
              {listings.map((home) => (
                <li key={home.id}>
                  <ListingCard listing={home} />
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
                  <span
                    data-area-photo={routes.area(area.state, area.city)}
                    className="relative aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-lg bg-surface-muted sm:aspect-[3/2] sm:w-full"
                  >
                    {photo ? (
                      <Image
                        src={photo.src}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 33vw, 112px"
                        style={photoPosition(photo)}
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
