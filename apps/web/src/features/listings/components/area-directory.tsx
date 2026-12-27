'use client';

import type { ListingArea } from '@homes/shared';
import { ArrowRight, Search } from 'lucide-react';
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

/** Nơi xem lần cuối, để bấm Back từ trang thành phố thì ảnh thu về đúng chỗ. Chỉ đổi khi khách rê hay Tab. */
let lastPicked: string | null = null;
const remember = (path: string) => {
  lastPicked = path;
};

/**
 * Mọi thành phố có nhà bán, xếp theo bang: vài thành phố hay vài trăm đều một kiểu. Ảnh thành phố phủ cả
 * màn hình và đứng yên, danh sách nằm trong tấm trắng nổi trên ảnh; rê vào tên nào thì hiện nơi đó. Màn hẹp không rê được nên mỗi hàng có ảnh nhỏ. Chữ lọc không lên URL, để HTML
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

  const [picked, setPicked] = useState(lastPicked);
  const pick = (path: string) => {
    remember(path);
    setPicked(path);
  };
  // Mới mở trang thì xem nơi nhiều nhà nhất; đang tìm thì xem kết quả đầu tiên.
  const first = isSearching ? groups[0]?.cities[0] : busiest(items, 1)[0];
  const active = items.find(({ path }) => path === picked)?.path ?? first?.path ?? null;

  return (
    <div
      data-full-bleed="inset"
      className="p-2 pb-0 [--panel:27rem] lg:grid lg:*:[grid-area:1/1] xl:[--panel:36rem]"
    >
      {/* Đứng yên khi cuộn, nên danh sách dài mấy thì rê tới đâu cũng thấy ảnh. */}
      <AreaStage
        areas={items}
        active={active}
        className="h-104 lg:sticky lg:top-2 lg:h-[calc(100dvh-1rem)] lg:min-h-120 lg:self-start lg:[--aside:calc(max(4.45cqw,50cqw-41rem)+var(--panel))] lg:[--depth:0.5] lg:[--focal:0.3] lg:[--zoom:1.12] lg:rtl:[--focal:0.7]"
      />
      <div className="relative z-1 max-lg:px-3 lg:-mx-2 lg:gutter lg:pointer-events-none">
        <div className="-mt-16 flex min-w-0 flex-col gap-6 rounded-2xl bg-surface p-5 shadow-md sm:p-8 lg:pointer-events-auto lg:ms-auto lg:mt-21 lg:mb-4 lg:w-(--panel) xl:p-10">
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
                className="-mt-6 grid border-t border-border-strong/50 first-of-type:mt-0 sm:max-lg:grid-cols-[8.5rem_minmax(0,1fr)]"
              >
                <h2
                  id={`state-${group.state}`}
                  className="scroll-mt-28 pt-4 text-text-muted sm:max-lg:pe-4 sm:max-lg:pt-8"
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
                        onMouseEnter={() => pick(path)}
                        onFocus={() => pick(path)}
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
                          <span className="flex items-center text-text-muted sm:shrink-0">
                            {t('home.areaHomes', { count, price: formatUsd(minPriceUsd) })}
                            <ArrowRight
                              aria-hidden
                              className={cn(
                                'ms-3 size-5 shrink-0 text-primary transition-[opacity,translate] duration-300 max-xl:hidden rtl:-scale-x-100',
                                path !== active && '-translate-x-2 opacity-0 rtl:translate-x-2',
                              )}
                            />
                          </span>
                        </span>
                      </AppLink>
                    </li>
                  ))}
                </ul>
                {group.canFold ? (
                  <Button
                    variant="ghost"
                    className="-ms-4 mb-2 justify-self-start underline underline-offset-4 sm:max-lg:col-start-2"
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
          <PhotoCredits photos={items.map(({ photo }) => photo)} className="text-text-muted" />
        </div>
      </div>
    </div>
  );
}
