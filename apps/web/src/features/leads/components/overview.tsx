'use client';

import { REPLY_TIME_DAYS, UPCOMING_TOUR_DAYS } from '@homes/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { FocusBand, OverviewColumns, OverviewSkeleton } from '@/components/common/focus-band';
import { WeeklyChart } from '@/components/common/weekly-chart';
import { formatNumber } from '@/lib/utils';
import { formatDuration } from '@/lib/format-duration';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { useInboxCounts, useOverview } from '../hooks';
import { DueClients, NextTours, WaitingClients } from './next-clients';
import { Funnel } from './funnel';
import { Results } from './results';
import { Workload } from './workload';

/**
 * Agent: ai đang chờ mình, sắp tới đi đâu, khách của mình đi tới bước nào. Quản lý: ai trong công ty đang nhiều
 * khách chờ, và cả công ty đang tăng hay giảm.
 * `homes`: nhà được hỏi nhiều.
 */
export function OverviewPanel({ homes }: { homes: ReactNode }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const locale = useLocale();
  const overview = useOverview();
  const counts = useInboxCounts();

  if (overview.isPending || counts.isPending) return <OverviewSkeleton />;
  if (overview.isError || counts.isError) {
    return (
      <AccountError
        error={overview.error ?? counts.error ?? new Error('No data')}
        onRetry={() => {
          void overview.refetch();
          void counts.refetch();
        }}
      />
    );
  }
  const { upcomingTours, medianReplyMinutes, results, funnel, weeks, agents } = overview.data;
  const { leads, sellerRequests, dueLeads } = counts.data;
  const total = leads + sellerRequests;
  const inbox = toPath(routes.inbox);
  const buyersHref = `${inbox}?status=new`;
  const sellersHref = `${inbox}?tab=sellers&status=new`;
  const visitsHref = toPath(routes.calendarVisits());
  const thisWeek = weeks.at(-1);
  const lastWeek = weeks.at(-2);
  const lastWeekHint = (count = 0) => t('overview.lastWeek', { value: formatNumber(count) });
  return (
    <div className="flex flex-col gap-6">
      <FocusBand
        headline={t(agents ? 'overview.teamWaiting' : 'overview.youWaiting', { count: total })}
        action={
          total > 0
            ? { href: leads > 0 ? buyersHref : sellersHref, label: t('overview.openInbox') }
            : upcomingTours > 0
              ? { href: visitsHref, label: t('overview.allTours') }
              : null
        }
        parts={[
          { label: t('overview.buyersWaiting'), value: leads, href: buyersHref },
          { label: t('overview.sellersWaiting'), value: sellerRequests, href: sellersHref },
        ]}
        chart={
          <WeeklyChart
            title={t('overview.weekly')}
            series={[t('inbox.buyers'), t('inbox.sellers')]}
            weeks={weeks.map(({ start, buyers, sellers }) => ({
              start,
              values: [buyers, sellers],
            }))}
          />
        }
        facts={[
          {
            label: t('overview.newClients'),
            value: thisWeek ? thisWeek.buyers + thisWeek.sellers : 0,
            hint: lastWeekHint(lastWeek && lastWeek.buyers + lastWeek.sellers),
          },
          {
            label: t('overview.views'),
            value: formatNumber(thisWeek?.views ?? 0),
            hint: lastWeekHint(lastWeek?.views),
          },
          {
            label: t('inbox.tours'),
            value: upcomingTours,
            hint: t('overview.toursHint', { count: UPCOMING_TOUR_DAYS }),
            href: visitsHref,
          },
          {
            label: t('overview.reply'),
            value: medianReplyMinutes === null ? '–' : formatDuration(medianReplyMinutes, locale),
            hint:
              medianReplyMinutes === null
                ? t('overview.replyNone')
                : t('overview.replyHint', { count: REPLY_TIME_DAYS }),
          },
        ]}
      />
      {/* Phần trống không hiện. */}
      <OverviewColumns
        lists={
          <>
            {dueLeads > 0 ? <DueClients /> : null}
            {agents ? (
              <Workload {...agents} />
            ) : (
              <>
                <WaitingClients />
                <NextTours />
              </>
            )}
            {homes}
          </>
        }
        charts={
          <>
            <Funnel funnel={funnel} />
            <WeeklyChart
              title={t('overview.viewsWeekly')}
              series={[t('report.views')]}
              weeks={weeks.map(({ start, views }) => ({ start, values: [views] }))}
            />
            <Results results={results} />
          </>
        }
      />
    </div>
  );
}
