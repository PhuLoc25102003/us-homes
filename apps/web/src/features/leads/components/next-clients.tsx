'use client';

import { OVERVIEW_ROWS, type Lead, type Thread } from '@homes/shared';
import { useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { FocusList, FocusRow } from '@/components/common/focus-band';
import { ListPanel, PanelRow } from '@/components/common/list-panel';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDay, formatVisit } from '@/lib/format-day';
import { formatDuration } from '@/lib/format-duration';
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

/** Khối đầu trang đứng cạnh biểu đồ, nên chỉ vừa chừng này người. */
const WAITING_ROWS = 3;

const MINUTE = 60_000;
const everyMinute = (onChange: () => void) => {
  const timer = setInterval(onChange, MINUTE);
  return () => clearInterval(timer);
};

/** Đã chờ bao lâu. Giờ ở server và ở máy người xem lệch nhau, nên chỉ tính ở trình duyệt. */
function Waited({ since }: { since: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const time = useSyncExternalStore(
    everyMinute,
    () => formatDuration((Date.now() - new Date(since).getTime()) / MINUTE, locale),
    () => null,
  );
  return time ? t('overview.waited', { time }) : null;
}

/**
 * Khách mua chưa được trả lời, mới nhất trước, trong khối tối đầu trang của agent. Không đọc được thì để trống:
 * câu mở đầu và nút ở ngay đó vẫn dẫn tới đúng danh sách.
 */
export function WaitingClients() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const query = useThreads({ status: 'new' });
  if (query.isPending) return <Skeleton className="mt-5 h-40 w-full bg-brand-fg/10" />;
  const clients = query.data?.pages[0]?.data ?? [];
  if (clients.length === 0) return null;
  return (
    <FocusList title={t('overview.clients')}>
      {clients.slice(0, WAITING_ROWS).map((thread) => (
        <FocusRow
          key={thread.id}
          href={`${toPath(routes.inbox)}?status=new&message=${encodeURIComponent(thread.id)}`}
          name={thread.name}
          aside={<Waited since={thread.lastAt} />}
        >
          <p className="truncate text-small text-brand-muted">{homesOf(thread)}</p>
        </FocusRow>
      ))}
    </FocusList>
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
