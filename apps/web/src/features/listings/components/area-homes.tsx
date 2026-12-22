import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import type { Area } from '../queries';
import { serializeSearch } from '../search-params';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';

/** Nội dung trang khu vực, dùng chung cho trang thành phố và trang ZIP. */
export function AreaHomes({ area, locale, t }: { area: Area; locale: Locale; t: Translate }) {
  const { city, state, zip, zips, listings } = area;
  const searchHref = serializeSearch(routes.homes, zip ? { zip } : { state, city });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-city font-light text-balance">
        {t('area.title', { place: area.place })}
      </h1>
      {zip ? (
        <AppLink
          href={localePath(locale, routes.area(state, city))}
          className="inline-flex min-h-11 items-center self-start underline"
        >
          {t('area.wholeCity', { place: area.cityPlace })}
        </AppLink>
      ) : null}
      {listings.length === 0 ? (
        <p className="text-text-muted">{t('search.emptyHint')}</p>
      ) : (
        <ListingGrid>
          {listings.map((home, index) => (
            <li key={home.id}>
              <ListingCard listing={home} priority={index < 3} />
            </li>
          ))}
        </ListingGrid>
      )}
      <Button asChild variant="secondary" className="self-start">
        <AppLink href={localePath(locale, searchHref)}>{t('search.loadMore')}</AppLink>
      </Button>
      {!zip && zips.length > 0 ? (
        <nav aria-labelledby="area-zips" className="flex flex-col gap-3">
          <h2 id="area-zips" className="text-h3 font-semibold">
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
    </div>
  );
}
