'use client';

import { LISTING_SORTS, PROPERTY_TYPES } from '@homes/shared';
import { useQueryStates } from 'nuqs';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { searchParsers } from '../search-params';

const SELECT_CLASS =
  'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-text';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-small font-medium">
      {label}
      {children}
    </label>
  );
}

const numberOrNull = (value: string) => (value === '' ? null : Number(value));

export function SearchFilters() {
  const { t } = useTranslation();
  const [filters, setFilters] = useQueryStates(searchParsers);
  return (
    <form
      role="search"
      aria-label={t('filters.label')}
      onSubmit={(event) => event.preventDefault()}
      className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7"
    >
      <Field label={t('filters.city')}>
        <Input
          value={filters.city ?? ''}
          onChange={(event) => void setFilters({ city: event.target.value || null })}
        />
      </Field>
      <Field label={t('filters.minPrice')}>
        <Input
          inputMode="numeric"
          value={filters.minPrice ?? ''}
          onChange={(event) => void setFilters({ minPrice: numberOrNull(event.target.value) })}
        />
      </Field>
      <Field label={t('filters.maxPrice')}>
        <Input
          inputMode="numeric"
          value={filters.maxPrice ?? ''}
          onChange={(event) => void setFilters({ maxPrice: numberOrNull(event.target.value) })}
        />
      </Field>
      <Field label={t('filters.beds')}>
        <select
          className={SELECT_CLASS}
          value={filters.beds ?? ''}
          onChange={(event) => void setFilters({ beds: numberOrNull(event.target.value) })}
        >
          <option value="">{t('filters.any')}</option>
          {[1, 2, 3, 4, 5].map((count) => (
            <option key={count} value={count}>
              {count}+
            </option>
          ))}
        </select>
      </Field>
      <Field label={t('filters.type')}>
        <select
          className={SELECT_CLASS}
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
        </select>
      </Field>
      <Field label={t('filters.sort')}>
        <select
          className={SELECT_CLASS}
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
        </select>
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
