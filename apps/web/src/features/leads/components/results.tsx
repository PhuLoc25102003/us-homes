'use client';

import { RESULT_DAYS, type Overview } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { ListPanel } from '@/components/common/list-panel';
import { LIST_ROW } from '@/components/common/message-list';
import { cn } from '@/lib/utils';

/** Khách đã đóng ra sao, nhiều nhất trước. Có vài lý do cố định nên danh sách không bao giờ dài. */
export function Results({ results }: Pick<Overview, 'results'>) {
  const { t } = useTranslation();
  const total = results.reduce((sum, { count }) => sum + count, 0);
  const bought = results.find(({ outcome }) => outcome === 'bought')?.count ?? 0;
  return (
    <ListPanel
      title={t('results.title')}
      hint={
        total === 0
          ? t('results.empty')
          : t('results.summary', { count: total, bought, days: RESULT_DAYS })
      }
    >
      {results.map(({ outcome, count }) => (
        <li
          key={outcome ?? 'none'}
          className={cn(LIST_ROW, 'flex min-h-14 flex-col justify-center py-3')}
        >
          <div className="flex items-baseline justify-between gap-4">
            <span className={cn(outcome === 'bought' && 'font-semibold')}>
              {t(outcome ? `results.outcome.${outcome}` : 'results.none')}
            </span>
            <span className="tabular-nums">{count}</span>
          </div>
          <div aria-hidden className="mt-2 h-1.5 rounded-full bg-surface-muted">
            <div
              className={cn(
                'h-full rounded-full',
                outcome === 'bought' ? 'bg-chart-1' : 'bg-border-strong',
              )}
              style={{ width: `${(count / total) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ListPanel>
  );
}
