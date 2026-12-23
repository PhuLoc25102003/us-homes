'use client';

import { DEFAULT_LOAN, estimateMonthlyPayment } from '@homes/shared';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { formatUsd } from '@/lib/utils';

interface Props {
  priceUsd: number;
  propertyTaxYearlyUsd: number | null;
  hoaMonthlyUsd: number | null;
}

const toNumber = (value: string, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** `null` khi người dùng nhập giá trị không hợp lệ. */
function estimate(input: Parameters<typeof estimateMonthlyPayment>[0]) {
  try {
    return estimateMonthlyPayment(input);
  } catch {
    return null;
  }
}

/** Ước tính trả góp, chạy hoàn toàn ở trình duyệt bằng logic dùng chung với API. */
export function MortgageCalculator({ priceUsd, propertyTaxYearlyUsd, hoaMonthlyUsd }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [down, setDown] = useState(String(DEFAULT_LOAN.downPaymentPct));
  const [rate, setRate] = useState(String(DEFAULT_LOAN.rateApr));
  const [years, setYears] = useState(String(DEFAULT_LOAN.termYears));

  const result = estimate({
    priceUsd,
    downPaymentPct: toNumber(down, DEFAULT_LOAN.downPaymentPct),
    rateApr: toNumber(rate, 0),
    termYears: toNumber(years, DEFAULT_LOAN.termYears),
    ...(propertyTaxYearlyUsd !== null && { propertyTaxYearlyUsd }),
    ...(hoaMonthlyUsd !== null && { hoaMonthlyUsd }),
  });

  const rows = result
    ? ([
        ['principal', result.principalAndInterestUsd],
        ['tax', result.propertyTaxUsd],
        ['insurance', result.insuranceUsd],
        ['hoa', result.hoaUsd],
      ] as const)
    : [];

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-lg border border-border bg-surface p-4"
    >
      <h2 id={`${id}-title`} className="text-h3 font-semibold">
        {t('mortgage.title')}
      </h2>
      <div className="mt-4 grid grid-cols-3 gap-3">
        <Field>
          <FieldLabel htmlFor={`${id}-down`}>{t('mortgage.down')}</FieldLabel>
          <Input
            id={`${id}-down`}
            inputMode="decimal"
            value={down}
            onChange={(event) => setDown(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-rate`}>{t('mortgage.rate')}</FieldLabel>
          <Input
            id={`${id}-rate`}
            inputMode="decimal"
            value={rate}
            onChange={(event) => setRate(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-term`}>{t('mortgage.term')}</FieldLabel>
          <Input
            id={`${id}-term`}
            inputMode="numeric"
            value={years}
            onChange={(event) => setYears(event.target.value)}
          />
        </Field>
      </div>
      <div aria-live="polite" className="mt-4">
        {result ? (
          <>
            <p className="text-h2 font-semibold">
              {formatUsd(result.totalMonthlyUsd)}
              <span className="text-small font-normal text-text-muted">
                {' '}
                {t('mortgage.perMonth')}
              </span>
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-1 text-small">
              {rows.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-text-muted">{t(`mortgage.${key}`)}</dt>
                  <dd className="text-right">{formatUsd(value)}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="text-small text-danger">{t('mortgage.invalid')}</p>
        )}
      </div>
      <p className="mt-3 text-tiny text-text-muted">{t('mortgage.disclaimer')}</p>
    </section>
  );
}
