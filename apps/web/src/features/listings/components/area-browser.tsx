import type { ListingArea } from '@homes/shared';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { formatUsd } from '@/lib/utils';
import { areaPhoto, photoPosition, windowCenter } from '../area-photos';
import { AreaPhotoTransition } from './area-photo-transition';
import { PhotoCredits } from './photo-credits';

const SHOWN = 4;

/** Màn rộng: ảnh mở ra phủ cả dải nên phải đủ lớn, nhưng không cần nét hơn thế. */
const SIZES = '(min-width: 1024px) 75vw, (min-width: 640px) 50vw, 75vw';

interface Props {
  areas: ListingArea[];
  totalAreas: number;
  locale: Locale;
  t: Translate;
}

/**
 * Vài thành phố nhiều nhà nhất, còn lại ở trang `/areas`. Màn rộng là một dải ảnh chia thành các ô đứng: rê
 * chuột hay Tab tới nơi nào thì ảnh nơi đó mở ra phủ cả dải (`area-window` trong `globals.css`), bấm thì chính
 * ảnh ấy thành đầu trang của thành phố. Màn hẹp là lưới hai cột.
 */
export function AreaBrowser({ areas, totalAreas, locale, t }: Props) {
  const items = areas.slice(0, SHOWN).map((area) => ({ ...area, photo: areaPhoto(area) }));
  return (
    <section aria-labelledby="areas-title">
      <div className="gutter mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="areas-title" className="font-display text-city font-light text-balance">
          {t('home.areas')}
        </h2>
        {totalAreas > items.length ? (
          <AppLink
            href={localePath(locale, routes.areas)}
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-6"
          >
            {t('home.allAreas', { count: totalAreas })}
          </AppLink>
        ) : null}
      </div>
      <ul
        style={{ '--count': items.length } as CSSProperties}
        className="relative isolate grid grid-cols-2 gap-3 px-(--gutter) sm:gap-5 lg:mx-1 lg:flex lg:h-[clamp(28rem,44vw,42rem)] lg:gap-0 lg:px-0"
      >
        {items.map(({ state, city, count, minPriceUsd, photo }, index) => (
          <li
            key={routes.area(state, city)}
            style={
              {
                '--index': index,
                '--at': photo ? windowCenter(photo, items.length) : undefined,
              } as CSSProperties
            }
            className="min-w-0 max-lg:odd:last:col-span-2 lg:flex-1"
          >
            <AppLink
              href={localePath(locale, routes.area(state, city))}
              className="group/area relative block h-[clamp(13rem,27vw,25rem)] outline-none lg:static lg:h-full"
            >
              <AreaPhotoTransition area={{ state, city }}>
                <span
                  data-area-photo={routes.area(state, city)}
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl bg-brand lg:area-window"
                >
                  {photo ? (
                    <Image
                      src={photo.src}
                      alt=""
                      fill
                      sizes={SIZES}
                      style={photoPosition(photo)}
                      className="object-cover"
                    />
                  ) : null}
                  <span className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-scrim/85 via-scrim/50 to-transparent" />
                </span>
              </AreaPhotoTransition>
              <span className="relative z-10 flex h-full flex-col justify-end rounded-xl p-4 text-on-scrim -outline-offset-6 outline-highlight group-focus-visible/area:outline-3 sm:p-5 lg:rounded-2xl lg:p-8 lg:area-words">
                <span className="font-display text-h1 font-light text-balance break-words lg:text-city">
                  {city}
                </span>
                <span className="lg:mt-1">
                  {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
                </span>
              </span>
            </AppLink>
          </li>
        ))}
      </ul>
      <PhotoCredits
        photos={items.map(({ photo }) => photo)}
        className="gutter pt-4 text-text-muted"
      />
    </section>
  );
}
