'use client';

import type { ListingArea } from '@homes/shared';
import { Search } from 'lucide-react';
import Image from 'next/image';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { areaPhoto } from '../area-photos';
import { busiest, groupByState } from '../place';
import { AreaStage } from './area-stage';
import { PhotoCredits } from './photo-credits';

/** Ít hơn mức này thì nhìn là thấy hết: không cần ô lọc, không thu gọn. */
const MANY = 12;
/** Số thành phố hiện sẵn của mỗi bang khi có nhiều nơi. */
const PER_STATE = 5;
/** Từ chừng này bang thì có ô chọn bang. */
const PICK_STATE_FROM = 4;

/**
 * Mọi thành phố có nhà bán, xếp theo bang: vài thành phố hay vài trăm đều một kiểu. Ảnh lớn đứng yên một
 * bên, rê vào tên nào thì hiện nơi đó. Màn hẹp không rê được nên mỗi hàng có ảnh nhỏ. Chữ lọc không lên URL, để HTML
 * tĩnh có đủ link cho máy tìm kiếm.
 */
export function AreaDirectory({ areas }: { areas: ListingArea[] }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const id = useId();
  const [text, setText] = useState('');
  const [state, setState] = useState('');
  const items = areas.map((area) => ({
    ...area,
    path: routes.area(area.state, area.city),
    photo: areaPhoto(area),
  }));
  const isLong = areas.length >= MANY;
  const isSearching = text.trim() !== '' || state !== '';
  const states = groupByState(items, '');
  const [expanded, setExpanded] = useState<string[]>([]);
  const groups = groupByState(
    state ? items.filter((area) => area.state === state) : items,
    text,
  ).map((group) => {
    const canFold = isLong && !isSearching && group.cities.length > PER_STATE;
    const isFolded = canFold && !expanded.includes(group.state);
    return { ...group, canFold, isFolded, top: busiest(group.cities, PER_STATE) };
  });

  const [picked, setPicked] = useState<string | null>(null);
  // Mới mở trang thì xem nơi nhiều nhà nhất; đang tìm thì xem kết quả đầu tiên.
  const first = isSearching ? groups[0]?.cities[0] : busiest(items, 1)[0];
  const active = picked ?? first?.path ?? null;

  return (
    <div className="gutter grid bg-bg lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-x-10 lg:ps-2 xl:grid-cols-2 xl:gap-x-16 dark:bg-surface-muted">
      <div className="pt-2 pb-10 max-lg:hidden">
        {/* Cao hết phần dưới header (76 px) và đứng yên khi cuộn, nên danh sách dài mấy cũng không hở. */}
        <AreaStage
          areas={items}
          active={active}
          // Ảnh ngang phủ khung cao nên tải theo chiều cao. Màn hẹp ẩn khung này: chỉ cần bản nhỏ nhất.
          sizes="(min-width: 1024px) 75rem, 1px"
          className="sticky top-21 h-[calc(100dvh-5.75rem)] min-h-96"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-6 py-10 lg:py-14">
        <h1 className="font-display text-city font-light text-balance">{t('area.allTitle')}</h1>
        {isLong ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-56 flex-1">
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
            {states.length >= PICK_STATE_FROM ? (
              <>
                <label htmlFor={`${id}-state`} className="sr-only">
                  {t('area.states')}
                </label>
                <Select
                  id={`${id}-state`}
                  shape="pill"
                  searchable
                  value={state}
                  onValueChange={(value) => {
                    setState(value);
                    setPicked(null);
                  }}
                  options={[
                    { value: '', label: t('area.allStates') },
                    ...states.map(({ state: value, name }) => ({ value, label: name })),
                  ]}
                />
              </>
            ) : null}
          </div>
        ) : null}
        {groups.length === 0 ? (
          <div role="status" className="flex flex-col items-start gap-3">
            <p className="text-h3 font-semibold break-words">
              {t('area.noMatch', { text: text.trim() })}
            </p>
            <p className="text-text-muted">{t('area.noMatchHint')}</p>
            <Button
              onClick={() => {
                setText('');
                setState('');
              }}
            >
              {t('area.showAll')}
            </Button>
          </div>
        ) : (
          groups.map((group) => (
            <section
              key={group.state}
              aria-labelledby={`state-${group.state}`}
              className="-mt-6 grid border-t border-border-strong/50 first-of-type:mt-0 sm:grid-cols-[8.5rem_minmax(0,1fr)]"
            >
              <h2
                id={`state-${group.state}`}
                className="scroll-mt-28 pe-4 pt-4 text-text-muted sm:max-lg:pt-8 lg:pt-4.5"
              >
                {group.name}
              </h2>
              <ul>
                {group.cities.map(({ path, city, count, minPriceUsd, photo }) => (
                  // Nơi đang thu gọn vẫn nằm trong HTML, để máy tìm kiếm đi theo link.
                  <li
                    key={path}
                    hidden={group.isFolded && !group.top.some((area) => area.path === path)}
                    className="not-first:border-t not-first:border-border"
                  >
                    <AppLink
                      href={toPath(path)}
                      onMouseEnter={() => setPicked(path)}
                      onFocus={() => setPicked(path)}
                      className="flex items-center gap-4 py-3 lg:min-h-15 lg:py-2"
                    >
                      <span className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-surface lg:hidden">
                        {photo ? (
                          <Image
                            src={photo.src}
                            alt=""
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="absolute inset-0 grid place-items-center font-display text-h2 font-light text-text-muted"
                          >
                            {city.charAt(0)}
                          </span>
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-x-6 max-sm:flex-col max-sm:items-start">
                        <span
                          className={cn(
                            'min-w-0 font-display text-h1 font-light break-words transition-[color,translate] duration-300 lg:text-h2',
                            path === active &&
                              'lg:translate-x-2 lg:text-primary lg:rtl:-translate-x-2',
                          )}
                        >
                          {city}
                        </span>
                        <span className="text-text-muted sm:shrink-0">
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
                  className="-ms-4 mb-2 justify-self-start underline underline-offset-4 sm:col-start-2"
                  aria-expanded={!group.isFolded}
                  onClick={() =>
                    setExpanded(
                      group.isFolded
                        ? [...expanded, group.state]
                        : expanded.filter((one) => one !== group.state),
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
