'use client';

import {
  assumedCosts,
  COST_YEARS,
  DEFAULT_LOAN,
  estimateHomeCost,
  type CostChoice,
  type HomeCost as Cost,
  type HomeCostFacts,
} from '@homes/shared';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AmountField, AmountRows, parseAmount } from '@/components/common/amounts';
import { SHEET } from '@/components/common/frame';
import { Button } from '@/components/ui/button';
import { cn, formatUsd } from '@/lib/utils';
import { rememberDownPayment, useDownPayment } from '../down-payment';

const MAIN_FIELDS = ['downUsd', 'rateApr', 'termYears'] as const;
const MORE_FIELDS = [
  'propertyTaxYearlyUsd',
  'insuranceYearlyUsd',
  'repairsYearlyUsd',
  'closingUsd',
] as const;
type FieldName = (typeof MAIN_FIELDS)[number] | (typeof MORE_FIELDS)[number];

/** `null` khi khách nhập giá trị không hợp lệ. */
function estimate(home: HomeCostFacts, choice: CostChoice): Cost | null {
  try {
    return estimateHomeCost(home, choice);
  } catch {
    return null;
  }
}

/** Phần lẻ dồn vào dòng khoản vay, để các dòng đã làm tròn cộng lại đúng bằng tổng. */
const loanRow = (cost: Cost) =>
  [cost.pmiUsd, cost.propertyTaxUsd, cost.insuranceUsd, cost.hoaUsd].reduce(
    (rest, part) => rest - Math.round(part),
    Math.round(cost.monthlyUsd),
  );

/** Chi phí thật của căn nhà. Chạy hoàn toàn ở trình duyệt, cùng công thức với bộ lọc của API. */
export function HomeCost({ home }: { home: HomeCostFacts }) {
  const { t } = useTranslation();
  const id = useId();
  const remembered = useDownPayment();
  const [typed, setTyped] = useState<Partial<Record<FieldName, string>>>({});
  const [isOpen, setIsOpen] = useState(false);

  const assumed = assumedCosts(home);
  const start: Record<FieldName, number> = {
    ...assumed,
    ...DEFAULT_LOAN,
    downUsd: Math.min(remembered ?? assumed.downUsd, home.priceUsd),
    propertyTaxYearlyUsd: home.propertyTaxYearlyUsd ?? assumed.propertyTaxYearlyUsd,
  };
  const choice = Object.fromEntries(
    [...MAIN_FIELDS, ...MORE_FIELDS].map((name) => [name, parseAmount(typed[name]) ?? start[name]]),
  ) as Record<FieldName, number>;
  const cost = estimate(home, choice);

  const change = (name: FieldName, text: string | undefined) => {
    setTyped({ ...typed, [name]: text });
    if (name !== 'downUsd') return;
    const amount = parseAmount(text);
    if (amount === undefined) rememberDownPayment(null);
    else if (Number.isInteger(amount) && amount >= 0) rememberDownPayment(amount);
  };
  const field = (name: FieldName) => (
    <AmountField
      key={name}
      label={t(`cost.fields.${name}`)}
      shape="pill"
      typed={typed[name]}
      start={start[name]}
      onChange={(text) => change(name, text)}
    />
  );
  /** Khách đã sửa thì không cần nói số từ đâu ra. */
  const source = (name: FieldName, isListed = false) =>
    parseAmount(typed[name]) !== undefined ? null : t(isListed ? 'cost.listed' : 'cost.estimated');

  return (
    <section aria-labelledby={`${id}-title`} className={cn(SHEET, 'flex flex-col gap-6')}>
      <div>
        <h2 id={`${id}-title`} className="font-display text-h1 font-light text-balance">
          {t('cost.title')}
        </h2>
        <p className="mt-1 text-text-muted">{t('cost.intro')}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">{MAIN_FIELDS.map(field)}</div>
      <div aria-live="polite">
        {cost ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ['cashToClose', cost.cashToCloseUsd],
                ['monthly', cost.monthlyUsd],
                ['total', cost.totalPaidUsd],
              ] as const
            ).map(([name, value]) => (
              <div
                key={name}
                className={cn(
                  'flex flex-col gap-1 rounded-xl p-5',
                  name === 'monthly' ? 'bg-primary-soft' : 'bg-surface-muted',
                )}
              >
                <dt className="font-medium">{t(`cost.${name}`, { count: COST_YEARS })}</dt>
                <dd className="text-h1 font-semibold">{formatUsd(value)}</dd>
                <dd className="text-small text-text-muted">
                  {t(`cost.${name}Hint`, {
                    amount: formatUsd(name === 'total' ? cost.equityUsd : cost.repairsUsd),
                  })}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-danger">{t('cost.invalid')}</p>
        )}
      </div>
      {cost ? (
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          <AmountRows
            title={t('cost.monthlyParts')}
            rows={[
              { label: t('cost.rows.loan'), value: loanRow(cost) },
              {
                label: t('cost.rows.tax'),
                note: source('propertyTaxYearlyUsd', home.propertyTaxYearlyUsd !== null),
                value: cost.propertyTaxUsd,
              },
              {
                label: t('cost.rows.insurance'),
                note: source('insuranceYearlyUsd'),
                value: cost.insuranceUsd,
              },
              ...(cost.pmiUsd > 0
                ? [{ label: t('cost.rows.pmi'), note: t('cost.pmiNote'), value: cost.pmiUsd }]
                : []),
              {
                label: t('cost.rows.hoa'),
                note: t(home.hoaMonthlyUsd === null ? 'cost.hoaMissing' : 'cost.listed'),
                value: cost.hoaUsd,
              },
              { label: t('cost.rows.monthly'), value: cost.monthlyUsd, isTotal: true },
            ]}
          />
          <AmountRows
            title={t('cost.cashParts')}
            rows={[
              { label: t('cost.rows.down'), value: cost.downUsd },
              {
                label: t('cost.rows.closing'),
                note: source('closingUsd'),
                value: cost.closingUsd,
              },
              { label: t('cost.rows.cash'), value: cost.cashToCloseUsd, isTotal: true },
            ]}
          />
        </div>
      ) : null}
      <div>
        <Button
          variant="secondary"
          aria-expanded={isOpen}
          aria-controls={`${id}-more`}
          onClick={() => setIsOpen(!isOpen)}
        >
          {t(isOpen ? 'cost.less' : 'cost.more')}
        </Button>
        <div id={`${id}-more`} hidden={!isOpen} className="fold-body">
          <div className="grid gap-4 pt-4 sm:grid-cols-2">{MORE_FIELDS.map(field)}</div>
        </div>
      </div>
      <p className="text-small text-text-muted">{t('cost.disclaimer')}</p>
    </section>
  );
}
