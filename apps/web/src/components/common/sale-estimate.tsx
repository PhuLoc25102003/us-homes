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
export function SaleEstimate({
  priceUsd = SAMPLE_PRICE_USD,
  isFramed = false,
}: {
  priceUsd?: number;
  /** Trong khu tài khoản thì có khung như các phần khác. Ở `/sell` đứng thẳng trên nền trang. */
  isFramed?: boolean;
}) {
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
      className={cn(
        'grid items-start gap-x-16 gap-y-8 lg:grid-cols-2 xl:gap-x-26',
        isFramed && cn(FRAME, 'p-4 sm:p-6'),
      )}
    >
      <div>
        <h2
          id={`${id}-title`}
          className={cn('font-display font-light text-balance', isFramed ? 'text-h1' : 'text-city')}
        >
          {t('sale.title')}
        </h2>
        <p className={cn('text-text-muted', isFramed ? 'mt-1' : 'mt-4')}>{t('sale.intro')}</p>
        <div className={cn('grid items-end gap-4 sm:grid-cols-2', isFramed ? 'mt-6' : 'mt-8')}>
          {FIELDS.map((name) => (
            <AmountField
              key={name}
              label={t(`sale.fields.${name}`)}
              shape={isFramed ? undefined : 'pill'}
              typed={typed[name]}
              start={start[name]}
              onChange={(text) => setTyped({ ...typed, [name]: text })}
            />
          ))}
        </div>
        <p className="mt-6 text-small text-text-muted">{t('sale.disclaimer')}</p>
      </div>
      <div className={cn('flex flex-col gap-6', !isFramed && 'rounded-2xl bg-surface p-5 sm:p-8')}>
        <div aria-live="polite">
          {sale ? (
            <div className={cn('rounded-xl p-4', isShort ? 'bg-warning-soft' : 'bg-primary-soft')}>
              <p className="font-medium">{t(isShort ? 'sale.short' : 'sale.takeHome')}</p>
              <p className="mt-1 text-h1 font-semibold">{formatUsd(Math.abs(sale.takeHomeUsd))}</p>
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
    </section>
  );
}
