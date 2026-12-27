import type { ListingArea } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { areaPhoto } from '../area-photos';
import { AreaSkyline } from './area-skyline';
import { PhotoCredits } from './photo-credits';

const SHOWN = 4;

interface Props {
  areas: ListingArea[];
  totalAreas: number;
  locale: Locale;
  t: Translate;
}

/** Vài thành phố nhiều nhà nhất (`AreaSkyline`), còn lại ở trang `/areas`. */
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
      <AreaSkyline areas={items} />
      <PhotoCredits
        photos={items.map(({ photo }) => photo)}
        className="gutter pt-4 text-text-muted"
      />
    </section>
  );
}
