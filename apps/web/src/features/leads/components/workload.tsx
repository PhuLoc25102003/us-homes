'use client';

import { NOBODY, type Overview } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { ListPanel, PanelRow } from '@/components/common/list-panel';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';

/** Khách mua đang mở của từng người: đang chờ và đã liên hệ. Ai có nhiều khách chờ nhất đứng đầu. Chỉ quản lý thấy. */
export function Workload({ count, top }: NonNullable<Overview['agents']>) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const max = Math.max(1, ...top.map(({ waiting, contacted }) => waiting + contacted));
  return (
    <ListPanel
      title={t('overview.workload')}
      hint={t('overview.workloadHint')}
      more={
        count > top.length ? { href: toPath(routes.staff), label: t('overview.allStaff') } : null
      }
    >
      {top.map(({ person, waiting, contacted }) => (
        <PanelRow
          key={person?.id ?? NOBODY}
          href={`${toPath(routes.inbox)}?agent=${encodeURIComponent(person?.id ?? NOBODY)}`}
          name={person?.name ?? t('overview.unassigned')}
          aside={
            <>
              <span className={cn(waiting > 0 && 'font-semibold text-text')}>
                {t('overview.waiting', { count: waiting })}
              </span>
              {` · ${t('overview.contacted', { count: contacted })}`}
            </>
          }
        >
          {/* Cùng một thước cho mọi người. Màu vàng là phần đang chờ, số ở trên đã nói rõ từng phần. */}
          <div aria-hidden className="mt-2 flex h-2.5 gap-0.5">
            {(
              [
                ['bg-chart-2', waiting],
                ['bg-chart-1', contacted],
              ] as const
            ).map(([color, count]) =>
              count > 0 ? (
                <div
                  key={color}
                  className={cn('h-full rounded-sm', color)}
                  style={{ width: `${(count / max) * 100}%` }}
                />
              ) : null,
            )}
          </div>
        </PanelRow>
      ))}
    </ListPanel>
  );
}
