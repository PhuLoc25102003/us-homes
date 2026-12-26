'use client';

import { LEAD_EXPORT_LIMIT, type Lead, type Thread } from '@homes/shared';
import { Download } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { ListToolbar } from '@/components/common/list-toolbar';
import { MessageSplit } from '@/components/common/message-list';
import { LastWords, MessageRow } from '@/components/common/message-row';
import { Avatar } from '@/components/common/person';
import { EmptyState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatNumber } from '@/lib/utils';
import {
  useDownloadLeads,
  useReadThread,
  useThread,
  useThreads,
  useTours,
  useTurns,
} from '../hooks';
import type { InboxFilter } from '../queries';
import { AddClient } from './add-client';
import { ClientKind, ClientPanel, type LeadViewer } from './client-panel';
import { TourLine } from './message-parts';
import { SentHomes } from './offered-homes';
import { MailFailed, ReplyDraft } from './reply-draft';
import { Timeline } from './timeline';
import { VisitCards } from './visit-cards';

function ThreadRow({ thread }: { thread: Thread }) {
  const { t } = useTranslation();
  const { name, photoUrl, lastAt, last, status, remindOn, isUnread, leads } = thread;
  const [newest] = leads;
  return (
    <span className="flex gap-3">
      <Avatar name={name} photoUrl={photoUrl} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <MessageRow name={name} createdAt={lastAt} {...{ status, remindOn, isUnread }}>
          {last.message || last.homes !== null ? (
            <LastWords
              text={last.message || t('homeSet.count', { count: last.homes ?? 0 })}
              fromClient={last.fromClient}
              isUnread={isUnread}
            />
          ) : newest ? (
            <TourLine {...newest} />
          ) : null}
          {newest ? (
            <span className="truncate text-small text-text-muted">
              {newest.listing.addressLine}
              {leads.length > 1
                ? `, ${t('inbox.moreHomes', { count: leads.length - 1 })}`
                : `, ${newest.listing.city}`}
            </span>
          ) : null}
        </MessageRow>
      </span>
    </span>
  );
}

function ThreadHead({ thread }: { thread: Thread }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={thread.name} photoUrl={thread.photoUrl} className="max-sm:hidden" />
      <div className="min-w-0">
        <h2 className="text-h3 font-semibold break-words">{thread.name}</h2>
        <p className="text-small text-text-muted">
          <ClientKind thread={thread} />
        </p>
      </div>
    </div>
  );
}

function ThreadTimeline({ thread }: { thread: Thread }) {
  const { t } = useTranslation();
  const query = useTurns(thread.id);
  useReadThread(thread);
  const { leads } = thread;
  return (
    <Timeline
      query={query}
      turns={query.data?.pages.flatMap(({ data }) => data)}
      client={thread.name}
      staff={t('reply.formerStaff')}
      addresses={
        leads.length > 1
          ? new Map(leads.map(({ id, listing }) => [id, listing.addressLine]))
          : undefined
      }
      homes={(set) => <SentHomes set={set} />}
      under={(turn) => (turn.isMailFailed ? <MailFailed threadId={thread.id} turn={turn} /> : null)}
    >
      <VisitCards leads={leads} />
    </Timeline>
  );
}

function DownloadLeads() {
  const { t } = useTranslation();
  const download = useDownloadLeads();
  return (
    <Button
      variant="secondary"
      className="flex-auto"
      loading={download.isPending}
      onClick={() =>
        download.mutate(undefined, {
          onSuccess: () =>
            toast.success(t('inbox.downloaded', { max: formatNumber(LEAD_EXPORT_LIMIT) })),
          onError: () => toast.error(t('inbox.downloadFailed')),
        })
      }
    >
      <Download aria-hidden className="size-5" />
      {t('inbox.download')}
    </Button>
  );
}

/** Việc làm với cả hộp thư, đứng cạnh tiêu đề trang. */
export function InboxActions({ canDownload }: { canDownload: boolean }) {
  return (
    <div className="flex gap-2 max-sm:w-full max-sm:*:h-auto max-sm:*:min-w-0 max-sm:*:flex-1 max-sm:*:px-3 max-sm:*:whitespace-normal">
      {canDownload ? <DownloadLeads /> : null}
      <AddClient />
    </div>
  );
}

/** Thông báo và mail mở bằng mã của một tin; gợi ý trùng số điện thoại mở bằng mã của cuộc. */
const idsOf = ({ id, leads }: Thread) => [...leads.map((lead) => lead.id), id];

/** Cuộc đang mở theo URL mà không có trong phần đã tải: đứng đầu danh sách. */
function useOpenedThread(query: ReturnType<typeof useThreads>, isFiltered: boolean) {
  const [messageId] = useQueryState('message', parseAsString);
  // Đang lọc hay tìm thì chỉ hiện đúng kết quả.
  const openId = isFiltered ? null : messageId;
  const loaded = query.data?.pages.flatMap(({ data }) => data);
  const isListed = !openId || !loaded || loaded.some((thread) => idsOf(thread).includes(openId));
  const opened = useThread(isListed ? null : openId);
  const extra = isListed ? undefined : opened.data;
  if (!extra || !query.data) return { query, isMissing: !isListed && opened.isMissing };
  const [first, ...rest] = query.data.pages;
  // Danh sách tải từ trước còn bản cũ của cuộc này thì chỉ giữ bản vừa lấy.
  const others = (first?.data ?? []).filter(({ id }) => id !== extra.id);
  return {
    query: {
      ...query,
      data: { pages: [{ data: [extra, ...others] }, ...rest] },
    },
    isMissing: false,
  };
}

interface LeadListProps {
  filter: InboxFilter;
  viewer: LeadViewer;
  /** Cột thông tin khách đang ẩn, theo cookie. */
  isInfoHidden: boolean;
  /** Ô lọc theo trạng thái và người phụ trách, nằm giữa ô tìm và danh sách. */
  children: ReactNode;
}

/** Hộp thư: mỗi khách một cuộc trò chuyện, dù họ hỏi bao nhiêu căn. */
export function LeadList({ filter, viewer, isInfoHidden, children }: LeadListProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const isFiltered = Boolean(text || filter.status || filter.agentId || filter.due);
  const { query, isMissing } = useOpenedThread(useThreads({ ...filter, text }), isFiltered);
  return (
    <MessageSplit
      query={query}
      idsOf={idsOf}
      looksFurther={false}
      tools={
        <>
          <ListToolbar
            search={{ label: t('inbox.searchBuyers'), value: text, onCommit: setText }}
          />
          {children}
          {isMissing ? (
            <div role="status" className="rounded-lg bg-warning-soft p-4 text-small">
              <p className="font-medium">{t('client.missingTitle')}</p>
              <p>{t('client.missingHint')}</p>
            </div>
          ) : null}
        </>
      }
      nameOf={({ name }) => name}
      row={(thread) => <ThreadRow thread={thread} />}
      head={(thread) => <ThreadHead thread={thread} />}
      foot={(thread) => <ReplyDraft thread={thread} sender={viewer.name} />}
      side={{
        label: t('inbox.clientInfo'),
        hideLabel: t('inbox.hideClientInfo'),
        isHiddenAtFirst: isInfoHidden,
        content: (thread) => <ClientPanel thread={thread} viewer={viewer} />,
      }}
      emptyTitle={t(
        filter.due && !text
          ? 'inbox.dueEmptyTitle'
          : isFiltered
            ? 'inbox.emptyStatusTitle'
            : 'inbox.buyersEmptyTitle',
      )}
      emptyHint={t(
        text
          ? 'inbox.emptySearchHint'
          : filter.due
            ? 'inbox.dueEmptyHint'
            : isFiltered
              ? 'inbox.emptyStatusHint'
              : 'inbox.buyersEmptyHint',
      )}
    >
      {(thread) => <ThreadTimeline thread={thread} />}
    </MessageSplit>
  );
}

function TourRow({ lead }: { lead: Lead }) {
  const { listing } = lead;
  return (
    <MessageRow {...lead}>
      <span className="truncate text-small text-text-muted">
        {`${listing.addressLine}, ${listing.city}`}
      </span>
      <TourLine {...lead} />
    </MessageRow>
  );
}

/** Cuộc trò chuyện của một buổi hẹn. Danh sách buổi hẹn chỉ có tin, nên cuộc phải tải riêng. */
function WithThread({
  leadId,
  fallback = null,
  children,
}: {
  leadId: string;
  fallback?: ReactNode;
  children: (thread: Thread) => ReactNode;
}) {
  const thread = useThread(leadId);
  return thread.data ? children(thread.data) : fallback;
}

function ThreadStates({ leadId }: { leadId: string }) {
  const { t } = useTranslation();
  const thread = useThread(leadId);
  if (thread.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-28" />
      </LoadingState>
    );
  }
  if (thread.isMissing) {
    return <EmptyState title={t('client.missingTitle')} description={t('client.missingHint')} />;
  }
  return (
    <AccountError
      error={thread.error ?? new Error('No data')}
      onRetry={() => void thread.refetch()}
    />
  );
}

/** Các buổi hẹn từ hôm nay, gần nhất trước. */
export function TourList({
  agentId,
  viewer,
  isInfoHidden,
}: { agentId?: string } & Pick<LeadListProps, 'viewer' | 'isInfoHidden'>) {
  const { t } = useTranslation();
  return (
    <MessageSplit
      query={useTours(agentId)}
      nameOf={({ name }) => name}
      row={(lead) => <TourRow lead={lead} />}
      head={({ id, name }) => (
        <WithThread
          leadId={id}
          fallback={<h2 className="text-h3 font-semibold break-words">{name}</h2>}
        >
          {(thread) => <ThreadHead thread={thread} />}
        </WithThread>
      )}
      foot={({ id }) => (
        <WithThread leadId={id}>
          {(thread) => <ReplyDraft thread={thread} sender={viewer.name} about={id} />}
        </WithThread>
      )}
      side={{
        label: t('inbox.clientInfo'),
        hideLabel: t('inbox.hideClientInfo'),
        isHiddenAtFirst: isInfoHidden,
        content: ({ id }) => (
          <WithThread leadId={id} fallback={<Skeleton className="h-72" />}>
            {(thread) => <ClientPanel thread={thread} viewer={viewer} />}
          </WithThread>
        ),
      }}
      emptyTitle={t('inbox.toursEmptyTitle')}
      emptyHint={t('inbox.toursEmptyHint')}
      loadingLabel={t('inbox.toursLoading')}
      moreLabel={t('inbox.toursMore')}
    >
      {({ id }) => (
        <WithThread leadId={id} fallback={<ThreadStates leadId={id} />}>
          {(thread) => <ThreadTimeline thread={thread} />}
        </WithThread>
      )}
    </MessageSplit>
  );
}
