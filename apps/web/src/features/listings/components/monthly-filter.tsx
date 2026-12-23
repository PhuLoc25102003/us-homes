'use client';

import { DEFAULT_LOAN } from '@homes/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DebouncedInput } from '@/components/common/debounced-input';
import { Field, FieldLabel } from '@/components/ui/field';
import { rememberDownPayment } from '../down-payment';
import { searchParsers, type SearchState } from '../search-params';

type Value = Pick<SearchState, 'maxMonthly' | 'downUsd'>;

/** Tìm theo tiền trả mỗi tháng, tính cả thuế, bảo hiểm và HOA. */
export function MonthlyFilter({
  value,
  onChange,
}: {
  value: Value;
  onChange: (value: Partial<Value>) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <>
      {(['maxMonthly', 'downUsd'] as const).map((name) => (
        <Field key={name}>
          <FieldLabel htmlFor={`${id}-${name}`}>{t(`filters.${name}`)}</FieldLabel>
          <DebouncedInput
            id={`${id}-${name}`}
            numeric
            aria-describedby={`${id}-${name}-hint`}
            value={value[name]?.toString() ?? ''}
            isValid={(text) => searchParsers[name].parse(text) !== null}
            onCommit={(text) => {
              const amount = searchParsers[name].parse(text);
              if (name === 'downUsd') rememberDownPayment(amount);
              onChange({ [name]: amount });
            }}
          />
          <p id={`${id}-${name}-hint`} className="text-small text-text-muted">
            {t(`filters.${name}Hint`, {
              rate: DEFAULT_LOAN.rateApr,
              years: DEFAULT_LOAN.termYears,
            })}
          </p>
        </Field>
      ))}
    </>
  );
}
