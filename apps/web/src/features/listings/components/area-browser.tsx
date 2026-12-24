'use client';

import type { ListingArea } from '@homes/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';
import { AreaSun } from './area-sun';
import { PhotoCredits } from './photo-credits';

/**
 * Vài thành phố nhiều nhà nhất, còn lại ở trang `/areas`. Nền là ban đêm, thành phố hiện ra ban ngày trong
 * mặt trời. Rê chuột hoặc focus vào tên nào thì mặt trời của nơi đó lướt ngang, che dần nơi trước.
 */
export function AreaBrowser({ areas, totalAreas }: { areas: ListingArea[]; totalAreas: number }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [active, setActive] = useState(0);
  const items = areas.map((area) => ({
    ...area,
    path: routes.area(area.state, area.city),
    photo: areaPhoto(area),
  }));

  return (
    <section
      aria-labelledby="areas-title"
      className="on-brand gutter grid items-center gap-x-20 gap-y-12 py-16 lg:grid-cols-2 lg:py-28 xl:gap-x-28"
    >
      <AreaSun
        areas={items}
        active={items[active]?.path ?? null}
        sizes="(min-width: 1024px) 40rem, 100vw"
        className="bg-brand-border/40 text-brand-muted"
      />
      <div className="flex min-w-0 flex-col">
        <h2 id="areas-title" className="mb-8 font-display text-section font-light lg:mb-12">
          {t('home.areas')}
        </h2>
        <ul className="border-b border-brand-border/50">
          {items.map(({ path, city, count, minPriceUsd }, index) => (
            <li key={path} className="border-t border-brand-border/50">
              <AppLink
                href={toPath(path)}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                className="flex flex-wrap items-center justify-between gap-x-6 py-5"
              >
                <span
                  className={cn(
                    'font-display text-city font-light transition-[color,translate] duration-300',
                    index === active && 'translate-x-2 text-highlight rtl:-translate-x-2',
                  )}
                >
                  {city}
                </span>
                <span className="text-brand-muted">
                  {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
                </span>
              </AppLink>
            </li>
          ))}
        </ul>
        {totalAreas > areas.length ? (
          <Button asChild variant="highlight" className="mt-8 self-start">
            <AppLink href={toPath(routes.areas)}>
              {t('home.allAreas', { count: totalAreas })}
            </AppLink>
          </Button>
        ) : null}
        <PhotoCredits photos={items.map(({ photo }) => photo)} className="pt-8" />
      </div>
    </section>
  );
}
