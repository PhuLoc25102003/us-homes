'use client';

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { AccountError } from './account-error';
import { EmptyState, LoadingState } from './state-views';

/** Khung của mọi danh sách quản lý: tách hẳn khỏi nền trang, các dòng ngăn nhau bằng đường kẻ. */
export const LIST_FRAME = 'overflow-clip rounded-xl border border-border bg-surface shadow-sm';
export const LIST_ROW = 'border-b border-border px-4 last:border-b-0 sm:px-5';

export function MessageListSkeleton({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <LoadingState label={label ?? t('inbox.loading')}>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-28" />
      ))}
    </LoadingState>
  );
}

interface Props<T> {
  /** Kết quả của `useInfiniteQuery`. */
  query: {
    data?: { pages: { data: T[] }[] };
    error: Error | null;
    isPending: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
    refetch: () => unknown;
  };
  emptyTitle: string;
  emptyHint: string;
  /** Mặc định nói về tin nhắn. */
  loadingLabel?: string;
  moreLabel?: string;
  children: (item: T) => ReactNode;
}

/** Danh sách tin của khách hay nhân viên, đủ 4 trạng thái. Mỗi phần tử do `children` dựng là một `li`. */
export function MessageList<T>({
  query,
  emptyTitle,
  emptyHint,
  loadingLabel,
  moreLabel,
  children,
}: Props<T>) {
  const { t } = useTranslation();
  if (query.isPending) return <MessageListSkeleton label={loadingLabel} />;
  const items = query.data?.pages.flatMap((page) => page.data);
  if (!items) {
    return (
      <AccountError
        error={query.error ?? new Error('No data')}
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (items.length === 0) return <EmptyState title={emptyTitle} description={emptyHint} />;
  return (
    <div className="flex flex-col gap-6">
      <ul className={LIST_FRAME}>{items.map(children)}</ul>
      {query.hasNextPage ? (
        <Button
          variant="secondary"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
          className="self-center"
        >
          {moreLabel ?? t('inbox.loadMore')}
        </Button>
      ) : null}
    </div>
  );
}

export function MessageItem({ className, children }: { className?: string; children: ReactNode }) {
  return <li className={cn(LIST_ROW, 'flex flex-col gap-2 py-5', className)}>{children}</li>;
}
