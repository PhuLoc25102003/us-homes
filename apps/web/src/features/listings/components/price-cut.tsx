'use client';

import { TrendingDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatUsd } from '@/lib/utils';

/**
 * Nhãn "Price cut" kèm số tiền. Không có gì khi giá không giảm trong 14 ngày qua, hoặc khi dữ liệu
 * nằm trong cache từ trước khi có trường này.
 */
export function PriceCut({ amount }: { amount: number | null | undefined }) {
  const { t } = useTranslation();
  if (!amount) return null;
  return (
    <span className="inline-flex items-center gap-1 text-small font-medium text-primary">
      <TrendingDown aria-hidden className="size-4" />
      {t('listing.priceCut', { amount: formatUsd(amount) })}
    </span>
  );
}
