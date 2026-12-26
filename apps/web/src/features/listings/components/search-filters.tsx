'use client';

import { listedFeatures, PROPERTY_TYPES, type FilterName } from '@homes/shared';
import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useIsWide } from '@/lib/use-is-wide';
import { cn } from '@/lib/utils';
import { describeEach, describeMonthly, describePrice, describeRooms } from '../describe-filters';
import { useHomeCount } from '../hooks';
import {
  NO_FILTERS,
  searchParsers,
  type SearchState,
  toFilters,
  toPlace,
  toPriceRange,
  withoutFilter,
} from '../search-params';
import { ChoicePills } from '@/components/common/choice-pills';
import { DebouncedInput } from '@/components/common/debounced-input';
import { MonthlyFilter } from './monthly-filter';
import { MoreFilters } from './more-filters';
import { PlaceSearch } from './place-search';
import { PriceRange } from './price-range';
import { SaveSearchButton } from './save-search-button';

const ROOMS = [1, 2, 3, 4, 5];

const numberOrNull = (value: string) => (value === '' ? null : Number(value));

const ON = 'border-primary bg-primary-soft hover:bg-primary-soft';

/** Số điều kiện đang bật. */
function Count({ value }: { value: number }) {
  return value > 0 ? (
    <span className="grid size-5 place-items-center rounded-full bg-primary text-small leading-none text-primary-fg">
      {value}
    </span>
  ) : null;
}

/** Chữ trên nút đóng bảng lọc, nói luôn sẽ thấy bao nhiêu nhà. */
function ShowLabel() {
  const { t } = useTranslation();
  const [state] = useQueryStates(searchParsers);
  const count = useHomeCount(toFilters(state), state.bbox);
  return count === undefined ? t('filters.show') : t('filters.showCount', { count });
}

/** Điều kiện nào đã hiện ngay trên nút của thanh lọc thì chỉ cần nhãn riêng khi nút đó bị ẩn. */
const CHIP_CLASS: Partial<Record<FilterName, string>> = {
  price: 'lg:hidden',
  beds: 'lg:hidden',
  baths: 'lg:hidden',
  type: 'xl:hidden',
  monthly: '2xl:hidden',
};

/** Nút xoá hết, chỉ có khi đang lọc. `hasMapReset`: bên cạnh đã có nút bỏ vùng bản đồ. */
export function ClearFilters({ hasMapReset = false }: { hasMapReset?: boolean }) {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const isFiltered =
    (state.bbox && !hasMapReset) || Object.values(describeEach(t, toFilters(state))).some(Boolean);
  if (!isFiltered) return null;
  return (
    <Button
      variant="ghost"
      className={cn('px-3 text-small underline underline-offset-4', hasMapReset && '-ms-3 -mb-2')}
      onClick={() => void setState(NO_FILTERS)}
    >
      {t('filters.reset')}
    </Button>
  );
}

interface Chip {
  key: string;
  label: string;
  className?: string;
  /** Phần URL đổi khi bỏ nhãn này. */
  off: Partial<SearchState>;
}

/** Điều kiện đang bật, mỗi điều kiện một nhãn, bấm vào là bỏ. */
export function AppliedFilters() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const { place: _place, ...labels } = describeEach(t, toFilters(state));
  const picked = listedFeatures(state.features);
  const applied = (Object.entries(labels) as [FilterName, string | null][]).flatMap(
    ([filter, label]): Chip[] => {
      if (!label) return [];
      if (filter !== 'features')
        return [{ key: filter, label, className: CHIP_CLASS[filter], off: withoutFilter(filter) }];
      // Mỗi đặc điểm một nhãn, để bỏ một thứ không mất các thứ còn lại.
      return picked.map((feature) => ({
        key: feature,
        label: t(`features.names.${feature}`),
        off: { features: picked.filter((other) => other !== feature).join(',') || null },
      }));
    },
  );
  if (applied.length === 0) return null;
  return (
    // Trên màn rộng có thể mọi nhãn đều ẩn: khi đó cả hàng không chiếm chỗ.
    <div className="flex flex-wrap items-center gap-2 lg:not-has-[>:not([class*='lg:hidden'])]:hidden">
      {applied.map(({ key, label, className, off }) => (
        <Button
          key={key}
          variant="secondary"
          className={cn('gap-1.5 bg-primary-soft text-small', className)}
          onClick={() => void setState(off)}
        >
          <span>
            <span className="sr-only">{t('search.relax')} </span>
            {label}
          </span>
          <X aria-hidden className="size-4" />
        </Button>
      ))}
    </div>
  );
}

/** Nút mở bảng chọn. Đang lọc thì nút hiện luôn điều kiện, khỏi phải mở ra xem lại. */
function FilterMenu({
  name,
  value,
  className,
  children,
}: {
  name: string;
  value?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" className={cn('group/menu hidden', className, value && ON)}>
          {value ? <span className="sr-only">{name}: </span> : null}
          {value ?? name}
          <ChevronDown
            aria-hidden
            className="size-4 transition-transform group-data-[state=open]/menu:rotate-180"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={name} className="flex w-96 flex-col gap-6 p-5">
        {children}
        <PopoverClose asChild>
          <Button>
            <ShowLabel />
          </Button>
        </PopoverClose>
      </PopoverContent>
    </Popover>
  );
}

export function SearchFilters() {
  const { t } = useTranslation();
  const id = useId();
  const isLg = useIsWide('lg');
  const isXl = useIsWide('xl');
  const is2xl = useIsWide('2xl');
  const [state, setState] = useQueryStates(searchParsers);
  const { beds, baths, type, bbox, minSqft, minYear, maxHoa, keyword, openHouse } = state;
  const { minGarage, maxStories, features } = state;
  const moreCount =
    listedFeatures(features).length +
    [minSqft, minYear, maxHoa, minGarage, maxStories, keyword, openHouse].filter(
      (value) => value !== null,
    ).length;
  const { minPrice, maxPrice } = toPriceRange(state);
  const place = toPlace(state);
  const { maxMonthly, downUsd } = state;
  const monthly = describeMonthly(t, { maxMonthly, downUsd });

  const price = describePrice(t, { minPrice, maxPrice });
  const rooms = describeRooms(t, { beds, baths });
  const roomOptions = [
    { value: null, label: t('filters.any') },
    ...ROOMS.map((count) => ({ value: count, label: `${count}+` })),
  ];

  const sections = [
    {
      name: t('filters.price'),
      value: price,
      className: 'lg:inline-flex',
      isOnBar: isLg,
      hasHeading: true,
      fields: (
        <>
          <PriceRange
            minPrice={minPrice}
            maxPrice={maxPrice}
            onChange={(next) => void setState(next)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor={`${id}-min`}>{t('filters.minPrice')}</FieldLabel>
              <DebouncedInput
                id={`${id}-min`}
                numeric
                value={state.minPrice?.toString() ?? ''}
                onCommit={(value) => void setState({ minPrice: numberOrNull(value) })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-max`}>{t('filters.maxPrice')}</FieldLabel>
              <DebouncedInput
                id={`${id}-max`}
                numeric
                value={state.maxPrice?.toString() ?? ''}
                onCommit={(value) => void setState({ maxPrice: numberOrNull(value) })}
              />
            </Field>
          </div>
        </>
      ),
    },
    {
      name: t('filters.rooms'),
      value: rooms,
      className: 'lg:inline-flex',
      isOnBar: isLg,
      fields: (
        <>
          <ChoicePills
            name={`${id}-beds`}
            legend={t('filters.beds')}
            value={beds}
            options={roomOptions}
            isJoined
            onChange={(value) => void setState({ beds: value })}
          />
          <ChoicePills
            name={`${id}-baths`}
            legend={t('filters.baths')}
            value={baths}
            options={roomOptions}
            isJoined
            onChange={(value) => void setState({ baths: value })}
          />
        </>
      ),
    },
    {
      name: t('filters.type'),
      value: type ? t(`filters.types.${type}`) : null,
      className: 'xl:inline-flex',
      isOnBar: isXl,
      fields: (
        <>
          <ChoicePills
            name={`${id}-type`}
            legend={t('filters.type')}
            value={type}
            options={[
              { value: null, label: t('filters.any') },
              ...PROPERTY_TYPES.map((value) => ({ value, label: t(`filters.types.${value}`) })),
            ]}
            onChange={(value) => void setState({ type: value })}
          />
        </>
      ),
    },
    {
      name: t('filters.monthly'),
      value: monthly,
      className: '2xl:inline-flex',
      isOnBar: is2xl,
      hasHeading: true,
      fields: (
        <MonthlyFilter value={{ maxMonthly, downUsd }} onChange={(next) => void setState(next)} />
      ),
    },
  ];
  // Điều kiện nào có nút riêng trên thanh thì không lặp lại trong hộp "Filters".
  const inDialog = sections.filter(({ isOnBar }) => !isOnBar);
  const onCount = moreCount + inDialog.filter(({ value }) => Boolean(value)).length;
  const isFiltered = Boolean(
    place.city ||
    place.state ||
    place.zip ||
    bbox ||
    moreCount ||
    sections.some(({ value }) => Boolean(value)),
  );

  return (
    <div role="search" aria-label={t('filters.label')} className="flex items-center gap-2">
      <PlaceSearch place={place} onChange={(next) => void setState({ ...next, bbox: null })} />
      {sections.map(({ name, value, className, fields }) => (
        <FilterMenu key={name} name={name} value={value} className={className}>
          {fields}
        </FilterMenu>
      ))}
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="secondary" className={cn('px-3 lg:px-4', onCount > 0 && ON)}>
            <SlidersHorizontal aria-hidden className="size-5" />
            {t('list.filters')} <Count value={onCount} />
          </Button>
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          hasClose={false}
          className="flex max-w-2xl flex-col gap-6 py-0 sm:py-0"
        >
          {/* Đứng yên khi cuộn: bảng lọc dài hơn màn hình điện thoại. */}
          <div className="sticky top-0 z-2 -mx-6 flex items-center justify-between gap-4 border-b border-border bg-surface py-3 ps-6 pe-3 sm:-mx-10 sm:ps-10 sm:pe-4">
            <DialogTitle className="font-display text-h1 font-light">
              {t('list.filters')}
            </DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" aria-label={t('login.close')}>
                <X aria-hidden className="size-5" />
              </Button>
            </DialogClose>
          </div>
          {inDialog.map(({ name, hasHeading, fields }) => (
            <section
              key={name}
              aria-label={name}
              className="flex flex-col gap-5 not-nth-[2]:border-t not-nth-[2]:border-border not-nth-[2]:pt-6"
            >
              {hasHeading ? <h2 className="text-h3 font-semibold">{name}</h2> : null}
              {fields}
            </section>
          ))}
          <section
            aria-label={t('filters.more')}
            className="not-nth-[2]:border-t not-nth-[2]:border-border not-nth-[2]:pt-6"
          >
            <MoreFilters
              value={{
                minSqft,
                minYear,
                maxHoa,
                minGarage,
                maxStories,
                features,
                keyword,
                openHouse,
              }}
              onChange={(next) => void setState(next)}
            />
          </section>
          <div className="sticky bottom-0 z-2 -mx-6 flex gap-2 border-t border-border bg-surface px-6 py-3 *:flex-1 sm:-mx-10 sm:px-10">
            {isFiltered ? (
              <Button variant="ghost" onClick={() => void setState(NO_FILTERS)}>
                {t('filters.reset')}
              </Button>
            ) : null}
            <DialogClose asChild>
              <Button>
                <ShowLabel />
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
      {/* Vùng bản đồ không lưu được: nó đổi theo từng lần kéo. */}
      {isFiltered && !bbox ? (
        <div className="ms-auto max-lg:hidden">
          <SaveSearchButton filters={toFilters(state)} />
        </div>
      ) : null}
    </div>
  );
}
