'use client';

import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@/components/ui/field';
import { searchParsers, type SearchState } from '../search-params';
import { ChoicePills } from './choice-pills';
import { DebouncedInput } from '@/components/common/debounced-input';

type MoreFilterValues = Pick<
  SearchState,
  'minSqft' | 'minYear' | 'maxHoa' | 'keyword' | 'openHouse'
>;

const NUMBERS = [
  { field: 'minSqft', maxLength: 9 },
  { field: 'minYear', maxLength: 4 },
  { field: 'maxHoa', maxLength: 6 },
] as const;

/** Các điều kiện ít dùng hơn: mở cửa cuối tuần, diện tích, năm xây, HOA, từ khoá. */
export function MoreFilters({
  value,
  onChange,
}: {
  value: MoreFilterValues;
  onChange: (value: Partial<MoreFilterValues>) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <ChoicePills
        name={`${id}-openHouse`}
        legend={t('openHouse.filter')}
        value={value.openHouse}
        options={[
          { value: null, label: t('filters.any') },
          { value: 'weekend', label: t('openHouse.thisWeekend') },
        ]}
        onChange={(openHouse) => onChange({ openHouse })}
      />
      {NUMBERS.map(({ field, maxLength }) => {
        const { parse } = searchParsers[field];
        return (
          <Field key={field}>
            <FieldLabel htmlFor={`${id}-${field}`}>{t(`filters.${field}`)}</FieldLabel>
            <DebouncedInput
              id={`${id}-${field}`}
              numeric
              maxLength={maxLength}
              aria-describedby={`${id}-${field}-hint`}
              value={value[field]?.toString() ?? ''}
              isValid={(text) => parse(text) !== null}
              onCommit={(text) => onChange({ [field]: parse(text) })}
            />
            <p id={`${id}-${field}-hint`} className="text-small text-text-muted">
              {t(`filters.${field}Hint`)}
            </p>
          </Field>
        );
      })}
      <Field>
        <FieldLabel htmlFor={`${id}-keyword`}>{t('filters.keyword')}</FieldLabel>
        <DebouncedInput
          id={`${id}-keyword`}
          maxLength={50}
          aria-describedby={`${id}-keyword-hint`}
          value={value.keyword ?? ''}
          isValid={(text) => searchParsers.keyword.parse(text) !== null}
          onCommit={(text) => onChange({ keyword: searchParsers.keyword.parse(text) })}
        />
        <p id={`${id}-keyword-hint`} className="text-small text-text-muted">
          {t('filters.keywordHint')}
        </p>
      </Field>
    </div>
  );
}
