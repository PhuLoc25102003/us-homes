'use client';

import { LISTING_SORTS, PROPERTY_TYPES } from '@homes/shared';
import { useQueryStates } from 'nuqs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { searchParsers } from '../search-params';
import { DebouncedInput } from './debounced-input';

const numberOrNull = (value: string) => (value === '' ? null : Number(value));

export function SearchFilters() {
  const { t } = useTranslation();
  const id = useId();
  const [filters, setFilters] = useQueryStates(searchParsers);
  return (
    <form
      role="search"
      aria-label={t('filters.label')}
      onSubmit={(event) => event.preventDefault()}
      className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7"
    >
      <Field>
        <FieldLabel htmlFor={`${id}-city`}>{t('filters.city')}</FieldLabel>
        <DebouncedInput
          id={`${id}-city`}
          value={filters.city ?? ''}
          onCommit={(city) => void setFilters({ city: city || null })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-min`}>{t('filters.minPrice')}</FieldLabel>
        <DebouncedInput
          id={`${id}-min`}
          numeric
          value={filters.minPrice?.toString() ?? ''}
          onCommit={(value) => void setFilters({ minPrice: numberOrNull(value) })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-max`}>{t('filters.maxPrice')}</FieldLabel>
        <DebouncedInput
          id={`${id}-max`}
          numeric
          value={filters.maxPrice?.toString() ?? ''}
          onCommit={(value) => void setFilters({ maxPrice: numberOrNull(value) })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-beds`}>{t('filters.beds')}</FieldLabel>
        <NativeSelect
          id={`${id}-beds`}
          value={filters.beds ?? ''}
          onChange={(event) => void setFilters({ beds: numberOrNull(event.target.value) })}
        >
          <option value="">{t('filters.any')}</option>
          {[1, 2, 3, 4, 5].map((count) => (
            <option key={count} value={count}>
              {count}+
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-type`}>{t('filters.type')}</FieldLabel>
        <NativeSelect
          id={`${id}-type`}
          value={filters.type ?? ''}
          onChange={(event) =>
            void setFilters({
              type: PROPERTY_TYPES.find((type) => type === event.target.value) ?? null,
            })
          }
        >
          <option value="">{t('filters.any')}</option>
          {PROPERTY_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`filters.types.${type}`)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-sort`}>{t('filters.sort')}</FieldLabel>
        <NativeSelect
          id={`${id}-sort`}
          value={filters.sort}
          onChange={(event) =>
            void setFilters({
              sort: LISTING_SORTS.find((sort) => sort === event.target.value) ?? 'newest',
            })
          }
        >
          {LISTING_SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {t(`filters.sorts.${sort}`)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Button
        variant="ghost"
        className="self-end"
        onClick={() =>
          void setFilters({
            city: null,
            state: null,
            zip: null,
            type: null,
            minPrice: null,
            maxPrice: null,
            beds: null,
            baths: null,
            sort: null,
          })
        }
      >
        {t('filters.reset')}
      </Button>
    </form>
  );
}
