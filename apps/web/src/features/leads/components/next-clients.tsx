'use client';

import { OVERVIEW_ROWS, type Lead } from '@homes/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { ListPanel, PanelRow } from '@/components/common/list-panel';
import { LocalTime } from '@/components/common/local-time';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDay, formatVisit } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLeads, useTours } from '../hooks';

interface Props {
  title: string;
  hint: string;
  emptyHint: string;
  href: string;
  moreLabel: string;
  query: ReturnType<typeof useLeads> | ReturnType<typeof useTours>;
  asideOf: (lead: Lead) => ReactNode;
}

function ClientPanel({ title, hint, emptyHint, href, moreLabel, query, asideOf }: Props) {
  const { t } = useTranslation();
  if (query.isPending) {
    return (
      <LoadingState label={t('inbox.loading')}>
        <Skeleton className="h-96" />
      </LoadingState>
    );
  }
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const clients = query.data.pages[0]?.data ?? [];
  return (
    <ListPanel
      title={title}
      hint={clients.length > 0 ? hint : emptyHint}
      more={clients.length > 0 ? { href, label: moreLabel } : null}
    >
      {clients.slice(0, OVERVIEW_ROWS).map((lead) => (
        <PanelRow key={lead.id} href={href} name={lead.name} aside={asideOf(lead)}>
          <p className="mt-1 text-small break-words text-text-muted">
            {`${lead.listing.addressLine}, ${lead.listing.city}`}
          </p>
        </PanelRow>
      ))}
    </ListPanel>
  );
}

/** Khách mua chưa được trả lời, mới nhất trước. */
export function WaitingClients() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <ClientPanel
      title={t('overview.clients')}
      hint={t('overview.clientsHint')}
      emptyHint={t('overview.clientsEmpty')}
      href={`${toPath(routes.inbox)}?status=new`}
      moreLabel={t('overview.allClients')}
      query={useLeads({ status: 'new' })}
      asideOf={({ createdAt }) => <LocalTime value={createdAt} dateOnly />}
    />
  );
}

/** Buổi hẹn từ hôm nay, gần nhất trước. */
export function NextTours() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const locale = useLocale();
  return (
    <ClientPanel
      title={t('overview.nextTours')}
      hint={t('overview.nextToursHint')}
      emptyHint={t('inbox.toursEmptyHint')}
      href={`${toPath(routes.inbox)}?tab=tours`}
      moreLabel={t('overview.allTours')}
      query={useTours(undefined)}
      asideOf={({ tour, tourDate, tourPart }) =>
        tour
          ? formatVisit(tour, locale)
          : tourDate && tourPart
            ? `${formatDay(tourDate, locale)}, ${t(`tour.parts.${tourPart}`).toLowerCase()}`
            : null
      }
    />
  );
}

/** Khách đã tới ngày gọi lại. Không có ai thì phần này không hiện. */
export function DueClients() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const locale = useLocale();
  return (
    <ClientPanel
      title={t('inbox.due')}
      hint={t('overview.dueHint')}
      emptyHint={t('inbox.dueEmptyTitle')}
      href={`${toPath(routes.inbox)}?due=today`}
      moreLabel={t('overview.allDue')}
      query={useLeads({ due: 'today' })}
      asideOf={({ remindOn }) => (remindOn ? formatDay(remindOn, locale) : null)}
    />
  );
}
