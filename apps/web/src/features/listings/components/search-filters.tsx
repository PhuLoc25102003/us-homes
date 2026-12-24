'use client';

import { PROPERTY_TYPES } from '@homes/shared';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { describeMonthly, describePrice, describeRooms } from '../describe-filters';
import { NO_FILTERS, searchParsers, toFilters, toPlace, toPriceRange } from '../search-params';
import { ChoicePills } from './choice-pills';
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

/** Nút mở bảng chọn. Đang lọc thì nút hiện luôn điều kiện, khỏi phải mở ra xem lại. */
function FilterMenu({
  name,
  value,
  count = 0,
  children,
}: {
  name: string;
  value?: string | null;
  /** Số điều kiện đang bật, cho bảng gom nhiều loại điều kiện. */
  count?: number;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          className={cn('group/menu max-sm:px-3', (value || count > 0) && ON)}
        >
          {value ? <span className="sr-only">{name}: </span> : null}
          {value ?? name} <Count value={count} />
          <ChevronDown
            aria-hidden
            className="size-4 transition-transform group-data-[state=open]/menu:rotate-180"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={name} className="flex flex-col gap-5">
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function SearchFilters() {
  const { t } = useTranslation();
  const id = useId();
  const [state, setState] = useQueryStates(searchParsers);
  const { beds, baths, type, bbox, minSqft, minYear, maxHoa, keyword, openHouse } = state;
  const moreCount = [minSqft, minYear, maxHoa, keyword, openHouse].filter(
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
  const isFiltered = Boolean(
    place.city ||
    place.state ||
    place.zip ||
    price ||
    monthly ||
    rooms ||
    type ||
    moreCount ||
    bbox,
  );

  const sections = [
    {
      name: t('filters.price'),
      value: price,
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
      name: t('filters.monthly'),
      value: monthly,
      fields: (
        <>
          <MonthlyFilter value={{ maxMonthly, downUsd }} onChange={(next) => void setState(next)} />
        </>
      ),
    },
    {
      name: t('filters.rooms'),
      value: rooms,
      fields: (
        <>
          <ChoicePills
            name={`${id}-beds`}
            legend={t('filters.beds')}
            value={beds}
            options={roomOptions}
            onChange={(value) => void setState({ beds: value })}
          />
          <ChoicePills
            name={`${id}-baths`}
            legend={t('filters.baths')}
            value={baths}
            options={roomOptions}
            onChange={(value) => void setState({ baths: value })}
          />
        </>
      ),
    },
    {
      name: t('filters.type'),
      value: type ? t(`filters.types.${type}`) : null,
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
      name: t('filters.more'),
      count: moreCount,
      fields: (
        <>
          <MoreFilters
            value={{ minSqft, minYear, maxHoa, keyword, openHouse }}
            onChange={(next) => void setState(next)}
          />
        </>
      ),
    },
  ];
  const onCount =
    moreCount + [price, monthly, rooms, type].filter((value) => Boolean(value)).length;
  // Vùng bản đồ không lưu được: nó đổi theo từng lần kéo.
  const actions = (
    <>
      {isFiltered && !bbox ? <SaveSearchButton filters={toFilters(state)} /> : null}
      {isFiltered ? (
        <Button variant="ghost" onClick={() => void setState(NO_FILTERS)}>
          {t('filters.reset')}
        </Button>
      ) : null}
    </>
  );

  return (
    <div role="search" aria-label={t('filters.label')} className="flex gap-2 lg:flex-wrap">
      <PlaceSearch place={place} onChange={(next) => void setState({ ...next, bbox: null })} />
      <div className="hidden lg:contents">
        {sections.map(({ fields, ...menu }) => (
          <FilterMenu key={menu.name} {...menu}>
            {fields}
          </FilterMenu>
        ))}
        <div className="flex gap-2 empty:hidden">{actions}</div>
      </div>
      {/* Màn hẹp: mọi điều kiện nằm sau một nút, để căn nhà đầu tiên lên cao. */}
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="secondary" className={cn('px-3 lg:hidden', onCount > 0 && ON)}>
            <SlidersHorizontal aria-hidden className="size-5" />
            {t('list.filters')} <Count value={onCount} />
          </Button>
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          className="flex flex-col gap-6 pb-0 sm:pb-0 lg:hidden"
        >
          <DialogTitle className="font-display text-h1 font-light">{t('list.filters')}</DialogTitle>
          {sections.map(({ name, fields }) => (
            <section
              key={name}
              aria-label={name}
              className="flex flex-col gap-5 border-t border-border pt-6"
            >
              {fields}
            </section>
          ))}
          <div className="sticky bottom-0 -mx-6 flex flex-col gap-1 border-t border-border bg-surface px-6 py-3 sm:-mx-10 sm:px-10">
            <DialogClose asChild>
              <Button>{t('filters.show')}</Button>
            </DialogClose>
            <div className="flex empty:hidden *:flex-1">{actions}</div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
