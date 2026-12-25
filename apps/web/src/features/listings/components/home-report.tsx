'use client';

import type { HomeReport as Report } from '@homes/shared';
import { CalendarDays } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { FocusBand, OverviewSkeleton } from '@/components/common/focus-band';
import { PANEL } from '@/components/common/frame';
import { PageHeading } from '@/components/common/page-heading';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { SaleEstimate } from '@/components/common/sale-estimate';
import { WeeklyChart } from '@/components/common/weekly-chart';
import { Button } from '@/components/ui/button';
import { formatDay } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsd } from '@/lib/utils';
import { useHomeReport, useSaleReport } from '../hooks';
import { ListingStatus } from './listing-status';
import { OpenHouses } from './open-houses';
import { PriceHistory } from './price-history';

function Visits({ tours }: Pick<Report, 'tours'>) {
  const { t } = useTranslation();
  const locale = useLocale();
  const rest = tours.count - tours.next.length;
  return (
    <section className={PANEL}>
      <h2 className="text-h2">{t('report.visits')}</h2>
      <p className="mt-1 max-w-[65ch] text-text-muted">
        {t(tours.count > 0 ? 'report.visitsHint' : 'report.visitsEmpty')}
      </p>
      <ul className="mt-3 empty:hidden">
        {tours.next.map(({ date, part }, index) => (
          <li
            // Hai người có thể xin cùng một buổi.
            key={index}
            className="flex items-center gap-3 border-t border-border py-3 font-medium"
          >
            <CalendarDays aria-hidden className="size-5 shrink-0 text-primary" />
            {formatDay(date, locale)}
            {part ? `, ${t(`tour.parts.${part}`).toLowerCase()}` : null}
          </li>
        ))}
      </ul>
      {rest > 0 ? (
        <p className="border-t border-border pt-3 text-text-muted">
          {t('report.visitsMore', { count: rest })}
        </p>
      ) : null}
    </section>
  );
}

/** Mở từ link agent gửi, không cần tài khoản. */
export function HomeReport({ token }: { token: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <ReportView
      report={useHomeReport(token)}
      missing={
        <EmptyState
          title={t('report.invalidTitle')}
          description={t('report.invalidHint')}
          action={
            <Button asChild variant="secondary">
              <AppLink href={toPath(routes.agents)}>{t('report.findAgent')}</AppLink>
            </Button>
          }
        />
      }
    />
  );
}

/** Như `HomeReport`, cho chủ nhà đã đăng nhập, mở từ trang nhà mình đang bán. */
export function SaleReport({ saleId, back }: { saleId: string; back: ReactNode }) {
  const { t } = useTranslation();
  return (
    <ReportView
      report={useSaleReport(saleId)}
      back={back}
      missing={
        <EmptyState title={t('mySale.noNumbersTitle')} description={t('mySale.noNumbersHint')} />
      }
    />
  );
}

interface ReportViewProps {
  report: ReturnType<typeof useHomeReport>;
  back?: ReactNode;
  /** Thay cho báo cáo khi không còn hoặc chưa có. */
  missing: ReactNode;
}

/** Chỉ có con số, không có ai là ai. */
function ReportView({ report, back, missing }: ReportViewProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const toPath = useLocalePath();
  const [now] = useState(() => new Date().toISOString());

  if (report.isPending) return <OverviewSkeleton />;
  if (report.isMissing) {
    return (
      <>
        <PageHeading back={back} title={t('report.title')} />
        {missing}
      </>
    );
  }
  if (!report.data) {
    return (
      <>
        <PageHeading back={back} title={t('report.title')} />
        <ErrorState
          title={t('errors.title')}
          description={t('errors.hint')}
          onRetry={() => void report.refetch()}
        />
      </>
    );
  }
  const { home, viewCount, savedCount, messageCount, tourCount, weeks, tours } = report.data;
  const isOnMarket = home.status === 'active' || home.status === 'pending';
  const thisWeek = weeks.at(-1);
  const newThisWeek = (count = 0) => (count > 0 ? t('report.newThisWeek', { count }) : undefined);
  const headline =
    messageCount > 0
      ? t('report.messagesHeadline', { count: messageCount })
      : savedCount > 0
        ? t('report.savedHeadline', { count: savedCount })
        : viewCount > 0
          ? t('report.viewsHeadline', { count: viewCount })
          : t('report.quietHeadline');

  return (
    <>
      <div>
        <PageHeading
          back={back}
          title={home.addressLine}
          intro={`${home.city}, ${home.state} ${home.postalCode}`}
        />
        <p className="mt-3 flex flex-wrap items-center gap-3 text-h2">
          {formatUsd(home.priceUsd)}
          <ListingStatus status={home.status} />
          <span className="text-small text-text-muted">
            {`${t('report.listed')} ${new Intl.DateTimeFormat(locale, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC',
            }).format(new Date(home.listedAt))}`}
          </span>
        </p>
      </div>
      <FocusBand
        headline={headline}
        hint={t('report.privacy')}
        action={{ href: toPath(routes.listing(home)), label: t('report.seeHome') }}
        chart={
          <WeeklyChart
            title={t('report.weekly')}
            series={[t('report.messages'), t('report.saved')]}
            weeks={weeks.map(({ start, messages, saved }) => ({
              start,
              values: [messages, saved],
            }))}
          />
        }
        facts={[
          { label: t('report.views'), value: viewCount, hint: newThisWeek(thisWeek?.views) },
          {
            label: t('report.messages'),
            value: messageCount,
            hint: newThisWeek(thisWeek?.messages),
          },
          { label: t('report.tours'), value: tourCount },
          { label: t('report.saved'), value: savedCount, hint: newThisWeek(thisWeek?.saved) },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <PriceHistory
            frame={PANEL}
            events={home.priceHistory}
            now={isOnMarket ? now : null}
            t={(key, options) => t(key, options ?? {})}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {isOnMarket ? <Visits tours={tours} /> : null}
          <OpenHouses
            openHouses={home.openHouses}
            hint={t('report.openHousesHint')}
            frame={PANEL}
          />
        </div>
      </div>
      {isOnMarket ? <SaleEstimate priceUsd={home.priceUsd} isFramed /> : null}
      {home.agent ? (
        <p>
          {t('report.questions')}{' '}
          <AppLink
            href={toPath(routes.agent({ id: home.agent.id, name: home.agent.displayName }))}
            className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
          >
            {home.agent.displayName}
          </AppLink>
        </p>
      ) : null}
    </>
  );
}
