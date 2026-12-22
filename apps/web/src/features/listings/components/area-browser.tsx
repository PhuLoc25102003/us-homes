'use client';

import type { ListingArea } from '@homes/shared';
import Image from 'next/image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';

/** Vài thành phố nhiều nhà nhất, còn lại ở trang `/areas`. Hai hay sáu thành phố đều chia đều chiều cao. Rê chuột hoặc focus vào tên nào thì hiện ảnh nơi đó. */
export function AreaBrowser({ areas, totalAreas }: { areas: ListingArea[]; totalAreas: number }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [active, setActive] = useState(0);
  const items = areas.map((area) => ({
    ...area,
    path: routes.area(area.state, area.city),
    photo: areaPhoto(area),
  }));
  const credits = items.flatMap(({ photo }) => photo?.credit ?? []);

  return (
    <section
      aria-labelledby="areas-title"
      className="on-brand grid lg:min-h-[44rem] lg:grid-cols-[53fr_47fr]"
    >
      <div className="relative aspect-[4/3] overflow-hidden lg:aspect-auto">
        {items.map(({ path, city, photo }, index) =>
          photo ? (
            <Image
              key={path}
              src={photo.src}
              alt={index === active ? t('listing.photoAlt', { address: city }) : ''}
              fill
              sizes="(min-width: 1024px) 53vw, 100vw"
              className={cn(
                'object-cover transition-[opacity,scale] duration-700',
                index !== active && 'scale-105 opacity-0',
              )}
            />
          ) : index === active ? (
            // Chưa nhà nào ở đó có ảnh: để tên thay cho một mảng trống.
            <p
              key={path}
              aria-hidden
              className="gutter absolute inset-0 grid place-items-center text-center font-display text-section font-light text-brand-muted"
            >
              {city}
            </p>
          ) : null,
        )}
      </div>
      <div className="gutter flex flex-col py-12 lg:py-20 lg:pl-20">
        <h2 id="areas-title" className="mb-8 font-display text-section font-light lg:mb-12">
          {t('home.areas')}
        </h2>
        <ul className="flex flex-1 flex-col">
          {items.map(({ path, city, count, minPriceUsd }, index) => (
            <li key={path} className="border-t border-brand-border/50 lg:max-h-32 lg:flex-1">
              <AppLink
                href={toPath(path)}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                className="flex flex-wrap items-center justify-between gap-x-6 py-5 lg:h-full"
              >
                <span
                  className={cn(
                    'font-display text-city font-light transition-[color,translate] duration-300',
                    index === active && 'translate-x-2 text-highlight',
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
        {credits.length > 0 ? (
          <p className="pt-8 text-tiny text-brand-muted">
            {t('home.photoCredits')}{' '}
            {credits.map(({ author, url }, index) => (
              <span key={url}>
                {index > 0 ? ', ' : ''}
                <a href={url} className="underline underline-offset-2">
                  {author}
                </a>
              </span>
            ))}{' '}
            <a
              href="https://creativecommons.org/licenses/by/2.0/"
              className="underline underline-offset-2"
            >
              (CC BY 2.0)
            </a>
          </p>
        ) : null}
      </div>
    </section>
  );
}
