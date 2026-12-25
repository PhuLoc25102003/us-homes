import type { ListingCard as Home } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { groupByCity, type CityHomes } from '../group-by-city';
import { ListingCard } from './listing-card';

interface Props {
  homes: Home[];
  /** Thứ tự thành phố. */
  areas: Pick<CityHomes, 'city' | 'state'>[];
  locale: Locale;
  t: Translate;
}

/**
 * Nhà gom theo thành phố, nhiều nhà trước. Màn hẹp thì mỗi thành phố là một hàng vuốt ngang, để
 * trang không dài theo số nhà. Phần tràn viền: đặt trực tiếp trong trang `data-full-bleed`.
 */
export function HomesByCity({ homes, areas, locale, t }: Props) {
  return (
    <div className="flex flex-col gap-10 lg:gap-16">
      {groupByCity(homes, areas).map(({ id, city, state, homes: inCity }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
          <div className="gutter mb-2 flex flex-wrap items-center justify-between gap-x-6">
            <h3 id={`${id}-title`} className="font-display text-h1 font-light text-balance">
              {city}, {state}
            </h3>
            <AppLink
              href={localePath(locale, routes.area(state, city))}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {t('agents.areaHomes', { place: city })}
            </AppLink>
          </div>
          <ul className="gutter flex snap-x gap-4 py-2 max-sm:overflow-x-auto sm:grid sm:grid-cols-2 lg:grid-cols-3">
            {inCity.map((home) => (
              <li
                key={home.id}
                className="max-sm:w-[78%] max-sm:shrink-0 max-sm:snap-center max-sm:only:w-full"
              >
                <ListingCard listing={home} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
