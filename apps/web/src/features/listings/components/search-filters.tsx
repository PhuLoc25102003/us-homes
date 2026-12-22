'use client';

import { PROPERTY_TYPES } from '@homes/shared';
import { ChevronDown } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn, formatUsdShort } from '@/lib/utils';
import { NO_FILTERS, searchParsers, toPlace, toPriceRange } from '../search-params';
import { ChoicePills } from './choice-pills';
import { DebouncedInput } from './debounced-input';
import { PlaceSearch } from './place-search';
import { PriceRange } from './price-range';

const ROOMS = [1, 2, 3, 4, 5];

const numberOrNull = (value: string) => (value === '' ? null : Number(value));

/** Nút mở bảng chọn. Đang lọc thì nút hiện luôn điều kiện, khỏi phải mở ra xem lại. */
function FilterMenu({
  name,
  value,
  children,
}: {
  name: string;
  value: string | null;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          className={cn(
            'group/menu max-sm:px-3',
            value && 'border-primary bg-primary-soft hover:bg-primary-soft',
          )}
        >
          {value ? <span className="sr-only">{name}: </span> : null}
          {value ?? name}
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
  const { beds, baths, type, bbox } = state;
  const { minPrice, maxPrice } = toPriceRange(state);
  const place = toPlace(state);

  let price = null;
  if (minPrice != null && maxPrice != null) {
    price = t('filters.priceRange', {
      min: formatUsdShort(minPrice),
      max: formatUsdShort(maxPrice),
    });
  } else if (maxPrice != null) {
    price = t('filters.priceUpTo', { price: formatUsdShort(maxPrice) });
  } else if (minPrice != null) {
    price = t('filters.priceFrom', { price: formatUsdShort(minPrice) });
  }
  const rooms = [
    beds ? t('filters.bedsMin', { count: beds }) : null,
    baths ? t('filters.bathsMin', { count: baths }) : null,
  ].filter(Boolean);
  const roomOptions = [
    { value: null, label: t('filters.any') },
    ...ROOMS.map((count) => ({ value: count, label: `${count}+` })),
  ];
  const isFiltered = Boolean(
    place.city || place.state || place.zip || price || rooms.length || type || bbox,
  );

  return (
    <div role="search" aria-label={t('filters.label')} className="flex flex-wrap gap-2">
      <PlaceSearch place={place} onChange={(next) => void setState({ ...next, bbox: null })} />
      <FilterMenu name={t('filters.price')} value={price}>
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
      </FilterMenu>
      <FilterMenu name={t('filters.rooms')} value={rooms.join(', ') || null}>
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
      </FilterMenu>
      <FilterMenu name={t('filters.type')} value={type ? t(`filters.types.${type}`) : null}>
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
      </FilterMenu>
      {isFiltered ? (
        <Button variant="ghost" onClick={() => void setState(NO_FILTERS)}>
          {t('filters.reset')}
        </Button>
      ) : null}
    </div>
  );
}
