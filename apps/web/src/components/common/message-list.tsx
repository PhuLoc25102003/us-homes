'use client';

import { ArrowLeft } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { AccountError } from './account-error';
import { FRAME, LIST_ROW, PANEL } from './frame';
import { EmptyState, LoadingState } from './state-views';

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

interface StatesProps<T> {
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
}

/** Đang tải, lỗi, trống; có dữ liệu thì `children` nhận mọi dòng đã tải và nút tải thêm. */
function ListStates<T>({
  query,
  emptyTitle,
  emptyHint,
  loadingLabel,
  moreLabel,
  children,
}: StatesProps<T> & { children: (items: T[], more: ReactNode) => ReactNode }) {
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
  return children(
    items,
    query.hasNextPage ? (
      <Button
        variant="secondary"
        loading={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
        className="self-center"
      >
        {moreLabel ?? t('inbox.loadMore')}
      </Button>
    ) : null,
  );
}

/** Danh sách tin, đủ 4 trạng thái. Mỗi phần tử do `children` dựng là một `li`. */
export function MessageList<T>({
  children,
  ...states
}: StatesProps<T> & { children: (item: T) => ReactNode }) {
  return (
    <ListStates {...states}>
      {(items, more) => (
        <div className="flex flex-col gap-6">
          <ul className={FRAME}>{items.map(children)}</ul>
          {more}
        </div>
      )}
    </ListStates>
  );
}

export function MessageItem({ className, children }: { className?: string; children: ReactNode }) {
  return <li className={cn(LIST_ROW, 'flex flex-col gap-2 py-5', className)}>{children}</li>;
}

interface SplitProps<T> extends StatesProps<T> {
  /** Tên của tin đang mở, cho trình đọc màn hình. */
  nameOf: (item: T) => string;
  /** Vài dòng tóm tắt, nằm trong một nút. */
  row: (item: T) => ReactNode;
  children: (item: T) => ReactNode;
}

/**
 * Hộp thư hai cột: danh sách gọn, và tin đang mở. Màn hẹp chỉ hiện một trong hai. Tin đang mở nằm
 * trên URL nên nút Back của trình duyệt quay lại danh sách.
 */
export function MessageSplit<T extends { id: string }>({
  nameOf,
  row,
  children,
  ...states
}: SplitProps<T>) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useQueryState('message', parseAsString);
  /** Nơi nhận focus sau khi bấm: tin vừa mở, hoặc dòng vừa quay lại. */
  const focusOn = useRef<string | null>(null);
  const takeFocus = (key: string) => (node: HTMLElement | null) => {
    if (!node || focusOn.current !== key) return;
    focusOn.current = null;
    node.focus();
  };
  return (
    <ListStates {...states}>
      {(items, more) => {
        const opened = items.find(({ id }) => id === openId);
        const shown = opened ?? items[0]!;
        return (
          <div className="grid gap-6 xl:grid-cols-[20rem_minmax(0,1fr)] xl:items-start">
            <div className={cn('flex min-w-0 flex-col gap-4', opened && 'max-xl:hidden')}>
              <ul className={FRAME}>
                {items.map((item) => (
                  <li key={item.id} className="border-b border-border last:border-b-0">
                    <button
                      type="button"
                      ref={takeFocus(`row-${item.id}`)}
                      aria-current={item.id === shown.id || undefined}
                      onClick={() => {
                        focusOn.current = `open-${item.id}`;
                        void setOpenId(item.id, { history: opened ? 'replace' : 'push' });
                      }}
                      className="flex w-full flex-col gap-1 px-4 py-3 text-start -outline-offset-3 transition-colors hover:bg-surface-muted xl:aria-[current]:bg-primary-soft"
                    >
                      {row(item)}
                    </button>
                  </li>
                ))}
              </ul>
              {more}
            </div>
            <section
              key={shown.id}
              ref={takeFocus(`open-${shown.id}`)}
              tabIndex={-1}
              aria-label={nameOf(shown)}
              className={cn(
                PANEL,
                'flex min-w-0 scroll-mt-24 flex-col gap-5 outline-none xl:sticky xl:top-28 xl:max-h-[calc(100dvh-8rem)] xl:overflow-y-auto',
                !opened && 'max-xl:hidden',
              )}
            >
              <Button
                variant="ghost"
                className="-ms-3 self-start xl:hidden"
                onClick={() => {
                  focusOn.current = `row-${shown.id}`;
                  void setOpenId(null);
                }}
              >
                <ArrowLeft aria-hidden className="size-5 rtl:rotate-180" />
                {t('inbox.back')}
              </Button>
              {children(shown)}
            </section>
          </div>
        );
      }}
    </ListStates>
  );
}
