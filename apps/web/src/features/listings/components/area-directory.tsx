'use client';

import type { ListingCity } from '@homes/shared';
import { Search } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsd } from '@/lib/utils';
import { groupByState } from '../place';

/** Ít hơn mức này thì nhìn là thấy hết, ô lọc chỉ thêm rối. */
const FILTER_FROM = 12;

/**
 * Mọi thành phố có nhà bán, xếp theo bang: vài thành phố hay vài trăm đều một kiểu. Chữ lọc không
 * lên URL, để HTML tĩnh có đủ link cho máy tìm kiếm.
 */
export function AreaDirectory({ cities }: { cities: ListingCity[] }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const id = useId();
  const [text, setText] = useState('');
  const groups = groupByState(cities, text);

  return (
    <div className="flex flex-col gap-8 lg:gap-12">
      {cities.length >= FILTER_FROM ? (
        <div className="relative max-w-md">
          <label htmlFor={id} className="sr-only">
            {t('area.filter')}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-text-muted"
          />
          <Input
            id={id}
            type="search"
            value={text}
            maxLength={100}
            placeholder={t('area.filter')}
            onChange={(event) => setText(event.target.value)}
            className="rounded-full pl-12"
          />
        </div>
      ) : null}
      {groups.length === 0 ? (
        <EmptyState
          title={t('area.noMatch', { text: text.trim() })}
          description={t('area.noMatchHint')}
          action={
            <Button variant="secondary" onClick={() => setText('')}>
              {t('area.showAll')}
            </Button>
          }
        />
      ) : (
        <div>
          {groups.map((group) => (
            <section
              key={group.state}
              aria-labelledby={`state-${group.state}`}
              className="grid gap-x-12 gap-y-2 border-t border-border py-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:py-8"
            >
              <h2 id={`state-${group.state}`} className="font-display text-h1 font-light">
                {group.name}
              </h2>
              <ul className="gap-x-8 sm:columns-2 xl:columns-3">
                {group.cities.map(({ city, state, count, minPriceUsd }) => (
                  <li key={city} className="break-inside-avoid">
                    <AppLink
                      href={toPath(routes.area(state, city))}
                      className="group/city flex min-h-11 flex-col justify-center py-1.5"
                    >
                      <span className="font-medium break-words underline-offset-4 group-hover/city:underline">
                        {city}
                      </span>
                      <span className="text-small text-text-muted">
                        {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
                      </span>
                    </AppLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
