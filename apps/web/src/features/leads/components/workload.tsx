'use client';

import { NOBODY, type Overview } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { ListPanel, PanelRow } from '@/components/common/list-panel';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';

/** Khách mua đang mở của từng người, ai có nhiều khách chờ nhất đứng đầu. Chỉ quản lý thấy. */
export function Workload({ count, top }: NonNullable<Overview['agents']>) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const max = Math.max(1, ...top.map(({ waiting }) => waiting));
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
          <div aria-hidden className="mt-2 h-1.5 rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-chart-1"
              style={{ width: `${(waiting / max) * 100}%` }}
            />
          </div>
        </PanelRow>
      ))}
    </ListPanel>
  );
}
