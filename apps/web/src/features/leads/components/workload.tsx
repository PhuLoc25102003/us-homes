'use client';

import { NOBODY, type Overview } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { FRAME, LIST_ROW } from '@/components/common/message-list';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';

/** Khách mua đang mở của từng người, ai có nhiều khách chờ nhất đứng đầu. Chỉ quản lý thấy. */
export function Workload({ agents }: { agents: NonNullable<Overview['agents']> }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const max = Math.max(1, ...agents.map(({ waiting }) => waiting));
  return (
    <section className={FRAME}>
      <div className="border-b border-border p-4 sm:px-5">
        <h2 className="text-h2">{t('overview.workload')}</h2>
        <p className="mt-1 text-small text-text-muted">{t('overview.workloadHint')}</p>
      </div>
      <ul>
        {agents.map(({ person, waiting, contacted }) => (
          <li key={person?.id ?? NOBODY} className={cn(LIST_ROW, 'py-3')}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <AppLink
                href={`${toPath(routes.inbox)}?agent=${encodeURIComponent(person?.id ?? NOBODY)}`}
                className="relative min-w-0 font-medium break-words underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline"
              >
                {person?.name ?? t('overview.unassigned')}
              </AppLink>
              <p className="text-small text-text-muted tabular-nums">
                <span className={cn(waiting > 0 && 'font-semibold text-text')}>
                  {t('overview.waiting', { count: waiting })}
                </span>
                {` · ${t('overview.contacted', { count: contacted })}`}
              </p>
            </div>
            <div aria-hidden className="mt-2 h-1.5 rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-chart-1"
                style={{ width: `${(waiting / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
