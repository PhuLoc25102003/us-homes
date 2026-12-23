'use client';

import { REPLY_TIME_DAYS, UPCOMING_TOUR_DAYS } from '@homes/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/message-list';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDuration } from '@/lib/format-duration';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useInboxCounts, useOverview } from '../hooks';
import { WeeklyClients } from './weekly-clients';
import { Workload } from './workload';

const TILES = 'grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4';
const TILE = cn(FRAME, 'flex flex-col gap-1 p-4 sm:p-5');

export function OverviewSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('overview.loading')}>
      <div className={TILES}>
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </LoadingState>
  );
}

interface TileProps {
  label: string;
  value: string | number;
  hint: string;
  href?: string;
}

/** Một con số. Có `href` thì cả ô mở đúng danh sách mà nó đếm. */
function Tile({ label, value, hint, href }: TileProps) {
  const content = (
    <>
      <span className="text-small text-text-muted">{label}</span>
      <span className={cn('text-h1 font-semibold', value === 0 && 'text-text-muted')}>{value}</span>
      <span className="text-small text-text-muted">{hint}</span>
    </>
  );
  return href ? (
    <AppLink href={href} className={cn(TILE, 'transition-colors hover:bg-surface-muted/50')}>
      {content}
    </AppLink>
  ) : (
    <div className={TILE}>{content}</div>
  );
}

/** Số của hôm nay, khách theo tuần, và việc của từng người. `children` đứng cuối, cạnh phần từng người. */
export function OverviewPanel({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const locale = useLocale();
  const overview = useOverview();
  const counts = useInboxCounts();

  if (overview.isPending) return <OverviewSkeleton />;
  if (overview.isError) {
    return <AccountError error={overview.error} onRetry={() => void overview.refetch()} />;
  }
  const { upcomingTours, medianReplyMinutes, weeks, agents } = overview.data;
  const inbox = toPath(routes.inbox);
  return (
    <div className="flex flex-col gap-6">
      <div className={TILES}>
        <Tile
          label={t('overview.buyersWaiting')}
          value={counts.data?.leads ?? '–'}
          hint={t('overview.waitingHint')}
          href={`${inbox}?status=new`}
        />
        <Tile
          label={t('overview.sellersWaiting')}
          value={counts.data?.sellerRequests ?? '–'}
          hint={t('overview.waitingHint')}
          href={`${inbox}?tab=sellers&status=new`}
        />
        <Tile
          label={t('inbox.tours')}
          value={upcomingTours}
          hint={t('overview.toursHint', { count: UPCOMING_TOUR_DAYS })}
          href={`${inbox}?tab=tours`}
        />
        <Tile
          label={t('overview.reply')}
          value={medianReplyMinutes === null ? '–' : formatDuration(medianReplyMinutes, locale)}
          hint={
            medianReplyMinutes === null
              ? t('overview.replyNone')
              : t('overview.replyHint', { count: REPLY_TIME_DAYS })
          }
        />
      </div>
      <WeeklyClients weeks={weeks} />
      <div className={cn('grid items-start gap-6', agents && 'xl:grid-cols-2')}>
        {agents ? <Workload agents={agents} /> : null}
        {children}
      </div>
    </div>
  );
}
