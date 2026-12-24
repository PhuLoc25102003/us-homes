'use client';

import { DEFAULT_SALE, estimateSale, type SaleChoice } from '@homes/shared';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AmountField, AmountRows, parseAmount } from '@/components/common/amounts';
import { FRAME } from '@/components/common/frame';
import { cn, formatUsd } from '@/lib/utils';

const FIELDS = ['priceUsd', 'owedUsd', 'agentFeesPct', 'closingPct', 'repairsUsd'] as const;
type FieldName = (typeof FIELDS)[number];

/** Giá ví dụ khi chưa biết căn nhà nào. */
const SAMPLE_PRICE_USD = 400_000;

/** `null` khi khách nhập giá trị không hợp lệ. */
function estimate(choice: SaleChoice) {
  try {
    return estimateSale(choice);
  } catch {
    return null;
  }
}

/** Bán xong chủ nhà cầm về bao nhiêu. Chạy hoàn toàn ở trình duyệt: số nợ không gửi đi đâu. */
export function SaleEstimate({ priceUsd = SAMPLE_PRICE_USD }: { priceUsd?: number }) {
  const { t } = useTranslation();
  const id = useId();
  const [typed, setTyped] = useState<Partial<Record<FieldName, string>>>({});
  const start: SaleChoice = { priceUsd, owedUsd: 0, repairsUsd: 0, ...DEFAULT_SALE };
  const choice = Object.fromEntries(
    FIELDS.map((name) => [name, parseAmount(typed[name]) ?? start[name]]),
  ) as Record<FieldName, number>;
  const sale = estimate(choice);
  const isShort = sale !== null && sale.takeHomeUsd < 0;

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(FRAME, 'flex flex-col gap-6 p-4 sm:p-6')}
    >
      <div>
        <h2 id={`${id}-title`} className="font-display text-h1 font-light text-balance">
          {t('sale.title')}
        </h2>
        <p className="mt-1 text-text-muted">{t('sale.intro')}</p>
      </div>
      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-2">
        <div className="grid items-end gap-4 sm:grid-cols-2">
          {FIELDS.map((name) => (
            <AmountField
              key={name}
              label={t(`sale.fields.${name}`)}
              typed={typed[name]}
              start={start[name]}
              onChange={(text) => setTyped({ ...typed, [name]: text })}
            />
          ))}
        </div>
        <div className="flex flex-col gap-6">
          <div aria-live="polite">
            {sale ? (
              <div
                className={cn('rounded-lg p-4', isShort ? 'bg-warning-soft' : 'bg-primary-soft')}
              >
                <p className="font-medium">{t(isShort ? 'sale.short' : 'sale.takeHome')}</p>
                <p className="mt-1 text-h1 font-semibold">
                  {formatUsd(Math.abs(sale.takeHomeUsd))}
                </p>
              </div>
            ) : (
              <p className="text-danger">{t('cost.invalid')}</p>
            )}
          </div>
          {sale ? (
            <AmountRows
              title={t('sale.parts')}
              // `0 -` thay vì dấu trừ, để khoản bằng 0 không hiện thành "-$0".
              rows={[
                { label: t('sale.rows.price'), value: choice.priceUsd },
                { label: t('sale.rows.owed'), value: 0 - choice.owedUsd },
                {
                  label: t('sale.rows.agentFees'),
                  note: t('sale.agentFeesNote'),
                  value: 0 - sale.agentFeesUsd,
                },
                {
                  label: t('sale.rows.closing'),
                  note: t('sale.closingNote'),
                  value: 0 - sale.closingUsd,
                },
                { label: t('sale.rows.repairs'), value: 0 - choice.repairsUsd },
                {
                  label: t(isShort ? 'sale.short' : 'sale.takeHome'),
                  value: isShort ? -sale.takeHomeUsd : sale.takeHomeUsd,
                  isTotal: true,
                },
              ]}
            />
          ) : null}
        </div>
      </div>
      <p className="text-small text-text-muted">{t('sale.disclaimer')}</p>
    </section>
  );
}
