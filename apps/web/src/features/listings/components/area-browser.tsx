import type { ListingArea } from '@homes/shared';
import Image from 'next/image';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';
import { AreaPhotoTransition } from './area-photo-transition';
import { PhotoCredits } from './photo-credits';

const SHOWN = 4;

/** Số cột trên màn rộng theo số thành phố, để hàng luôn đầy. */
const COLUMNS: Record<number, string> = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
};

/** Ảnh ngang phủ ô đứng nên tải rộng hơn bề ngang của ô. */
const SIZES: Record<number, string> = {
  2: '(min-width: 640px) 50vw, 75vw',
  3: '(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 75vw',
  4: '(min-width: 1024px) 34vw, (min-width: 640px) 50vw, 75vw',
};

interface Props {
  areas: ListingArea[];
  totalAreas: number;
  locale: Locale;
  t: Translate;
}

/** Vài thành phố nhiều nhà nhất, mỗi nơi một tấm ảnh. Còn lại ở trang `/areas`. */
export function AreaBrowser({ areas, totalAreas, locale, t }: Props) {
  const items = areas.slice(0, SHOWN).map((area) => ({ ...area, photo: areaPhoto(area) }));
  return (
    <section aria-labelledby="areas-title" className="gutter">
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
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
      <ul className={cn('grid grid-cols-2 gap-3 sm:gap-5', COLUMNS[items.length])}>
        {items.map(({ state, city, count, minPriceUsd, photo }) => (
          <li key={routes.area(state, city)}>
            <AppLink
              href={localePath(locale, routes.area(state, city))}
              className="group/area relative flex h-[clamp(13rem,27vw,25rem)] flex-col justify-end overflow-hidden rounded-xl bg-brand p-4 sm:p-5 text-on-scrim"
            >
              {photo ? (
                <AreaPhotoTransition area={{ state, city }}>
                  <span className="absolute inset-0 overflow-hidden rounded-xl">
                    <Image
                      src={photo.src}
                      alt=""
                      fill
                      sizes={SIZES[items.length] ?? SIZES[2]}
                      className="object-cover transition-transform duration-700 group-hover/area:scale-[1.03]"
                    />
                  </span>
                </AreaPhotoTransition>
              ) : null}
              <span className="absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-scrim/85 via-scrim/50 to-transparent" />
              <span className="relative font-display text-h1 font-light break-words">{city}</span>
              <span className="relative">
                {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
              </span>
            </AppLink>
          </li>
        ))}
      </ul>
      <PhotoCredits photos={items.map(({ photo }) => photo)} className="pt-4 text-text-muted" />
    </section>
  );
}
