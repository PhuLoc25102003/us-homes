'use client';

import type { ListingArea } from '@homes/shared';
import { Search } from 'lucide-react';
import Image from 'next/image';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';
import { busiest, groupByState } from '../place';
import { PhotoCredits } from './photo-credits';

/** Ít hơn mức này thì nhìn là thấy hết: không cần ô lọc, không thu gọn. */
const MANY = 12;
/** Số thành phố hiện sẵn của mỗi bang khi có nhiều nơi. */
const PER_STATE = 5;
/** Từ chừng này bang thì có hàng tên bang để nhảy tới. */
const JUMP_FROM = 4;

/**
 * Mọi thành phố có nhà bán, xếp theo bang: vài thành phố hay vài trăm đều một kiểu. Cùng cách trình
 * bày với phần khu vực ở trang chủ nhưng nền theo giao diện sáng hoặc tối: ảnh lớn đứng yên một bên, rê vào tên nào thì hiện nơi đó. Màn
 * hẹp không rê được nên mỗi hàng có ảnh nhỏ. Chữ lọc không lên URL, để HTML tĩnh có đủ link cho máy
 * tìm kiếm.
 */
export function AreaDirectory({ areas }: { areas: ListingArea[] }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const id = useId();
  const [text, setText] = useState('');
  const items = areas.map((area) => ({
    ...area,
    path: routes.area(area.state, area.city),
    photo: areaPhoto(area),
  }));
  const isLong = areas.length >= MANY;
  const isSearching = text.trim() !== '';
  const [expanded, setExpanded] = useState<string[]>([]);
  const groups = groupByState(items, text).map((group) => {
    const canFold = isLong && !isSearching && group.cities.length > PER_STATE;
    const isFolded = canFold && !expanded.includes(group.state);
    return { ...group, canFold, isFolded, top: busiest(group.cities, PER_STATE) };
  });

  // Chỉ tải ảnh của nơi đã rê tới, vì có thể có vài trăm thành phố.
  const [seen, setSeen] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked ?? groups[0]?.cities[0]?.path ?? null;
  const show = (path: string) => {
    setSeen((before) => [...new Set([...before, ...(active ? [active] : []), path])]);
    setPicked(path);
  };

  return (
    <div className="grid bg-bg dark:bg-surface-muted lg:grid-cols-[53fr_47fr]">
      <div className="hidden lg:block">
        <div className="sticky top-0 h-dvh">
          <div className="relative h-full overflow-hidden">
            {items
              .filter(({ path }) => path === active || seen.includes(path))
              .map(({ path, city, photo }) =>
                photo ? (
                  <Image
                    key={path}
                    src={photo.src}
                    alt={path === active ? t('listing.photoAlt', { address: city }) : ''}
                    fill
                    loading="eager"
                    // Màn hẹp ẩn khung này nên chỉ cần bản nhỏ nhất.
                    sizes="(min-width: 1024px) 53vw, 1px"
                    className={cn(
                      'object-cover transition-[opacity,scale] duration-700',
                      path !== active && 'scale-105 opacity-0',
                    )}
                  />
                ) : path === active ? (
                  <p
                    key={path}
                    aria-hidden
                    className="absolute inset-0 grid place-items-center p-8 text-center font-display text-section font-light text-text-muted"
                  >
                    {city}
                  </p>
                ) : null,
              )}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-8 py-10 max-lg:gutter lg:gap-10 lg:py-16 lg:ps-20 lg:gutter-end">
        <h1 className="font-display text-section font-light text-balance">{t('area.allTitle')}</h1>
        {isLong ? (
          <div className="relative max-w-md">
            <label htmlFor={id} className="sr-only">
              {t('area.filter')}
            </label>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 start-4 size-5 -translate-y-1/2 text-text-muted"
            />
            <Input
              id={id}
              type="search"
              value={text}
              maxLength={100}
              placeholder={t('area.filter')}
              onChange={(event) => {
                setText(event.target.value);
                setPicked(null);
              }}
              className="rounded-full ps-12"
            />
          </div>
        ) : null}
        {isLong && !isSearching && groups.length >= JUMP_FROM ? (
          <nav aria-label={t('area.states')}>
            <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1">
              {groups.map(({ state, name }) => (
                <li key={state} className="shrink-0">
                  <a
                    href={`#state-${state}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-border-strong bg-surface px-4 transition-colors hover:bg-surface-muted"
                  >
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {groups.length === 0 ? (
          <div role="status" className="flex flex-col items-start gap-3">
            <p className="text-h3 font-semibold break-words">
              {t('area.noMatch', { text: text.trim() })}
            </p>
            <p className="text-text-muted">{t('area.noMatchHint')}</p>
            <Button onClick={() => setText('')}>{t('area.showAll')}</Button>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.state} aria-labelledby={`state-${group.state}`}>
              <h2
                id={`state-${group.state}`}
                className="mb-3 scroll-mt-28 font-medium text-text-muted"
              >
                {group.name}
              </h2>
              <ul>
                {group.cities.map(({ path, city, count, minPriceUsd, photo }) => (
                  // Nơi đang thu gọn vẫn nằm trong HTML, để máy tìm kiếm đi theo link.
                  <li
                    key={path}
                    hidden={group.isFolded && !group.top.some((area) => area.path === path)}
                    className="border-t border-border-strong/50"
                  >
                    <AppLink
                      href={toPath(path)}
                      onMouseEnter={() => show(path)}
                      onFocus={() => show(path)}
                      className="flex items-center gap-4 py-3 lg:py-4"
                    >
                      <span className="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-md bg-surface lg:hidden">
                        {photo ? (
                          <Image
                            src={photo.src}
                            alt=""
                            fill
                            sizes="96px"
                            className="object-cover"
                          />
                        ) : null}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6">
                        <span
                          className={cn(
                            'min-w-0 font-display text-h1 font-light break-words transition-[color,translate] duration-300',
                            path === active &&
                              'lg:translate-x-2 lg:text-primary lg:rtl:-translate-x-2',
                          )}
                        >
                          {city}
                        </span>
                        <span className="text-text-muted">
                          {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
                        </span>
                      </span>
                    </AppLink>
                  </li>
                ))}
              </ul>
              {group.canFold ? (
                <Button
                  variant="ghost"
                  className="mt-1 -ms-4 underline underline-offset-4"
                  aria-expanded={!group.isFolded}
                  onClick={() =>
                    setExpanded(
                      group.isFolded
                        ? [...expanded, group.state]
                        : expanded.filter((state) => state !== group.state),
                    )
                  }
                >
                  {group.isFolded
                    ? t('area.showState', { count: group.cities.length, state: group.name })
                    : t('area.foldState', { state: group.name })}
                </Button>
              ) : null}
            </section>
          ))
        )}
        <PhotoCredits
          photos={items.map(({ photo }) => photo)}
          className="mt-auto text-text-muted"
        />
      </div>
    </div>
  );
}
