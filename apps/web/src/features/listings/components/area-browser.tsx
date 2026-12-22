'use client';

import type { ListingArea } from '@homes/shared';
import Image from 'next/image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';

/** Danh sách thành phố đang có nhà bán. Rê chuột hoặc focus vào tên nào thì hiện ảnh nơi đó. */
export function AreaBrowser({ areas }: { areas: ListingArea[] }) {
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
      className="on-brand grid lg:min-h-[51rem] lg:grid-cols-[53fr_47fr]"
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
          ) : null,
        )}
      </div>
      <div className="gutter flex flex-col py-12 lg:py-24 lg:pl-20">
        <h2 id="areas-title" className="mb-8 font-display text-section font-light lg:mb-12">
          {t('home.areas')}
        </h2>
        <ul>
          {items.map(({ path, city, count, minPriceUsd }, index) => (
            <li key={path} className="border-t border-brand-border/50">
              <AppLink
                href={toPath(path)}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                className="flex flex-wrap items-center justify-between gap-x-6 py-5 lg:min-h-28"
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
        {credits.length > 0 ? (
          <p className="mt-auto pt-8 text-tiny text-brand-muted">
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
