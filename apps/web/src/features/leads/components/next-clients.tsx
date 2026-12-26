'use client';

import { OVERVIEW_ROWS, type Lead, type Thread } from '@homes/shared';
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
import { useThreads, useTours } from '../hooks';

interface Client {
  id: string;
  name: string;
  address: string;
  aside: ReactNode;
}

interface Props<T extends Lead | Thread> {
  title: string;
  hint: string;
  href: string;
  moreLabel: string;
  query: Pick<ReturnType<typeof useThreads>, 'isPending' | 'error'> & {
    data?: { pages: { data: T[] }[] };
    refetch: () => unknown;
  };
  rowOf: (item: T) => Client;
}

/** Không có ai thì không hiện: dải đầu trang đã nói rõ còn bao nhiêu người chờ. */
function ClientPanel<T extends Lead | Thread>({
  title,
  hint,
  href,
  moreLabel,
  query,
  rowOf,
}: Props<T>) {
  const { t } = useTranslation();
  if (query.isPending) {
    return (
      <LoadingState label={t('inbox.loading')}>
        <Skeleton className="h-96" />
      </LoadingState>
    );
  }
  if (!query.data) {
    return (
      <AccountError
        error={query.error ?? new Error('No data')}
        onRetry={() => void query.refetch()}
      />
    );
  }
  const clients = query.data.pages[0]?.data ?? [];
  if (clients.length === 0) return null;
  return (
    <ListPanel title={title} hint={hint} more={{ href, label: moreLabel }}>
      {clients
        .slice(0, OVERVIEW_ROWS)
        .map(rowOf)
        .map(({ id, name, address, aside }) => (
          <PanelRow key={id} href={href} name={name} aside={aside}>
            <p className="mt-1 text-small break-words text-text-muted">{address}</p>
          </PanelRow>
        ))}
    </ListPanel>
  );
}

/** Các căn khách này hỏi, gọn trong một dòng. */
const homesOf = ({ leads }: Thread) => leads.map(({ listing }) => listing.addressLine).join(', ');

/** Khách mua chưa được trả lời, mới nhất trước. */
export function WaitingClients() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <ClientPanel
      title={t('overview.clients')}
      hint={t('overview.clientsHint')}
      href={`${toPath(routes.inbox)}?status=new`}
      moreLabel={t('overview.allClients')}
      query={useThreads({ status: 'new' })}
      rowOf={(thread) => ({
        ...thread,
        address: homesOf(thread),
        aside: <LocalTime value={thread.lastAt} dateOnly />,
      })}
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
      href={toPath(routes.calendarVisits())}
      moreLabel={t('overview.allTours')}
      query={useTours(undefined)}
      rowOf={({ id, name, listing, tour, tourDate, tourPart }) => ({
        id,
        name,
        address: `${listing.addressLine}, ${listing.city}`,
        aside: tour
          ? formatVisit(tour, locale)
          : tourDate && tourPart
            ? `${formatDay(tourDate, locale)}, ${t(`tour.parts.${tourPart}`).toLowerCase()}`
            : null,
      })}
    />
  );
}

/** Khách đã tới ngày gọi lại. */
export function DueClients() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const locale = useLocale();
  return (
    <ClientPanel
      title={t('inbox.due')}
      hint={t('overview.dueHint')}
      href={`${toPath(routes.inbox)}?due=today`}
      moreLabel={t('overview.allDue')}
      query={useThreads({ due: 'today' })}
      rowOf={(thread) => ({
        ...thread,
        address: homesOf(thread),
        aside: thread.remindOn ? formatDay(thread.remindOn, locale) : null,
      })}
    />
  );
}
