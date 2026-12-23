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
import { FRAME } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import { rememberDownPayment, useDownPayment } from '../down-payment';

const MAIN_FIELDS = ['downUsd', 'rateApr', 'termYears'] as const;
const MORE_FIELDS = [
  'propertyTaxYearlyUsd',
  'insuranceYearlyUsd',
  'repairsYearlyUsd',
  'closingUsd',
] as const;
type FieldName = (typeof MAIN_FIELDS)[number] | (typeof MORE_FIELDS)[number];

/** "50,000" và "$50,000" đều là 50000. Ô trống là chưa nhập. */
function parseAmount(text: string | undefined): number | undefined {
  const digits = (text ?? '').replace(/[$,%\s]/g, '');
  return digits === '' ? undefined : Number(digits);
}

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

function Rows({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; note?: string | null; value: number; isTotal?: boolean }[];
}) {
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <dl className="mt-2">
        {rows.map(({ label, note, value, isTotal }) => (
          <div
            key={label}
            className={cn(
              'flex items-baseline justify-between gap-4 border-t border-border py-2',
              isTotal && 'font-semibold',
            )}
          >
            <dt>
              {label}
              {note ? <span className="block text-small text-text-muted">{note}</span> : null}
            </dt>
            <dd>{formatUsd(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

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

  const change = (name: FieldName, text: string) => {
    setTyped({ ...typed, [name]: text });
    if (name !== 'downUsd') return;
    const amount = parseAmount(text);
    if (amount === undefined) rememberDownPayment(null);
    else if (Number.isInteger(amount) && amount >= 0) rememberDownPayment(amount);
  };
  const field = (name: FieldName) => (
    <Field key={name}>
      <FieldLabel htmlFor={`${id}-${name}`}>{t(`cost.fields.${name}`)}</FieldLabel>
      <Input
        id={`${id}-${name}`}
        inputMode="decimal"
        autoComplete="off"
        maxLength={12}
        value={typed[name] ?? formatNumber(start[name])}
        onChange={(event) => change(name, event.target.value)}
        // Để trống rồi rời ô thì hiện lại số ban đầu.
        onBlur={() => {
          if (typed[name]?.trim() === '') setTyped({ ...typed, [name]: undefined });
        }}
      />
    </Field>
  );
  /** Khách đã sửa thì không cần nói số từ đâu ra. */
  const source = (name: FieldName, isListed = false) =>
    parseAmount(typed[name]) !== undefined ? null : t(isListed ? 'cost.listed' : 'cost.estimated');

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(FRAME, 'flex flex-col gap-6 p-4 sm:p-6')}
    >
      <div>
        <h2 id={`${id}-title`} className="text-h2 font-semibold">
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
                  'flex flex-col gap-1 rounded-lg p-4',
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
          <Rows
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
          <Rows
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
        <div id={`${id}-more`} hidden={!isOpen} className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">{MORE_FIELDS.map(field)}</div>
        </div>
      </div>
      <p className="text-small text-text-muted">{t('cost.disclaimer')}</p>
    </section>
  );
}
