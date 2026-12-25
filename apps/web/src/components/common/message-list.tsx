'use client';

import { ArrowLeft, ArrowUp } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { AccountError } from './account-error';
import { FRAME, LIST_ROW } from './frame';
import { LoadMore } from './load-more';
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
    isFetchNextPageError: boolean;
    fetchNextPage: (options?: { cancelRefetch?: boolean }) => unknown;
    refetch: () => unknown;
  };
  emptyTitle: string;
  emptyHint: string;
  /** Việc làm được khi chưa có gì. */
  emptyAction?: ReactNode;
  /** Mặc định nói về tin nhắn. */
  loadingLabel?: string;
  moreLabel?: string;
}

interface ListStatesProps<T> extends StatesProps<T> {
  /** Chỗ đứng của phần báo đang tải, lỗi hay trống. */
  stateClassName?: string;
  children: (items: T[], more: ReactNode) => ReactNode;
}

/** Đang tải, lỗi, trống; có dữ liệu thì `children` nhận mọi dòng đã tải và nút tải thêm. */
function ListStates<T>({
  query,
  emptyTitle,
  emptyHint,
  emptyAction,
  loadingLabel,
  moreLabel,
  stateClassName,
  children,
}: ListStatesProps<T>) {
  const { t } = useTranslation();
  if (query.isPending) {
    return (
      <div className={stateClassName}>
        <MessageListSkeleton label={loadingLabel} />
      </div>
    );
  }
  const items = query.data?.pages.flatMap((page) => page.data);
  if (!items) {
    return (
      <div className={stateClassName}>
        <AccountError
          error={query.error ?? new Error('No data')}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className={stateClassName}>
        <EmptyState title={emptyTitle} description={emptyHint} action={emptyAction} />
      </div>
    );
  }
  return children(
    items,
    query.hasNextPage ? (
      <LoadMore
        isLoading={query.isFetchingNextPage}
        isError={query.isFetchNextPageError}
        onLoad={() => void query.fetchNextPage({ cancelRefetch: false })}
      >
        {moreLabel ?? t('inbox.loadMore')}
      </LoadMore>
    ) : null,
  );
}

/** Danh sách tin, đủ 4 trạng thái. Mỗi phần tử do `children` dựng là một `li`. */
export function MessageList<T>({
  children,
  groupBy,
  ...states
}: StatesProps<T> & {
  /** Gom các dòng giống nhau. Trống thì mỗi phần tử một dòng. */
  groupBy?: (items: T[]) => T[][];
  children: (item: T, group: T[]) => ReactNode;
}) {
  return (
    <ListStates {...states}>
      {(items, more) => (
        <div className="flex flex-col gap-6">
          <ul className={FRAME}>
            {(groupBy?.(items) ?? items.map((item) => [item])).map(
              (group) => group[0] && children(group[0], group),
            )}
          </ul>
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
  /** Ô tìm và bộ lọc, đứng đầu cột danh sách để cuộc trò chuyện có trọn chiều cao. */
  tools?: ReactNode;
  /** Gom các tin của cùng một người thành một dòng. Trống thì mỗi tin một dòng. */
  groupBy?: (items: T[]) => T[][];
  /** Tên của tin đang mở, cho trình đọc màn hình. */
  nameOf: (item: T) => string;
  /** Vài dòng tóm tắt, nằm trong một nút. `group` là mọi tin của dòng đó. */
  row: (item: T, group: T[]) => ReactNode;
  /** Tên và căn nhà của tin đang mở. Đứng yên khi nội dung cuộn. `open` chuyển sang tin khác trong nhóm. */
  head: (item: T, group: T[], open: (id: string) => void) => ReactNode;
  /** Ô nhập hay hàng nút trả lời. Đứng yên ở đáy khi nội dung cuộn. */
  foot?: (item: T) => ReactNode;
  children: (item: T) => ReactNode;
}

/** Tin mở từ thông báo nằm sâu hơn mức này thì thôi, không tải cả danh sách để tìm. */
const SEARCH_LIMIT = 100;

/**
 * Ghi khoảng cách từ đầu trang tới hộp thư, để hộp thư cao vừa phần còn lại của cửa sổ. Tính theo trang chứ
 * không theo chỗ đang cuộn tới: nếu không thì cứ cuộn là khung phình ra, thu vào.
 */
function trackTop(node: HTMLElement | null) {
  if (!node) return;
  const measure = () => {
    const top = node.getBoundingClientRect().top + window.scrollY;
    node.style.setProperty('--split-top', `${Math.round(top)}px`);
  };
  const layout = new ResizeObserver(measure);
  layout.observe(document.body);
  return () => layout.disconnect();
}

interface BackToStartProps {
  /** Vạch đo ở đầu nội dung. Là ref để mở một tin không phải vẽ lại cả hộp thư. */
  top: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * Về đầu cuộc trò chuyện. Chỉ hiện khi đã lướt qua khỏi đầu một đoạn. Đứng ngay trên ô trả lời, `children`.
 */
function WithBackToStart({ top, children }: BackToStartProps) {
  const { t } = useTranslation();
  const [isFar, setIsFar] = useState(false);
  useEffect(() => {
    const mark = top.current;
    if (!mark) return;
    const watch = new IntersectionObserver((entries) => {
      const last = entries.at(-1);
      if (last) setIsFar(!last.isIntersecting);
    });
    watch.observe(mark);
    return () => watch.disconnect();
  }, [top]);
  const goToStart = () => {
    const frame = top.current?.parentElement;
    frame?.scrollTo({ top: 0 });
    frame?.focus({ preventScroll: true });
  };
  return (
    <>
      {isFar ? (
        <Button
          variant="secondary"
          size="icon"
          aria-label={t('reply.toStart')}
          onClick={goToStart}
          className="absolute end-4 -top-14 bg-surface shadow-md sm:end-6"
        >
          <ArrowUp aria-hidden className="size-5" />
        </Button>
      ) : null}
      {children}
    </>
  );
}

/**
 * Hộp thư hai cột cao cố định: danh sách gọn, và tin đang mở, mỗi bên cuộn riêng. Màn hẹp chỉ hiện một
 * trong hai, tin đang mở vẫn cuộn trong khung nên tên khách và ô trả lời luôn ở đó. Tin đang mở nằm
 * trên URL nên nút Back của trình duyệt quay lại danh sách.
 */
export function MessageSplit<T extends { id: string }>({
  tools,
  groupBy = (items) => items.map((item) => [item]),
  nameOf,
  row,
  head,
  foot,
  children,
  ...states
}: SplitProps<T>) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useQueryState('message', parseAsString);
  /**
   * Chưa chọn tin nào thì màn rộng mở tin đầu, và giữ tin đó: danh sách tự xếp lại khi có lời mới mà
   * đổi luôn tin đang mở thì mất chữ đang gõ.
   */
  const [firstId, setFirstId] = useState<string | null>(null);
  const loaded = states.query.data?.pages.flatMap((page) => page.data) ?? [];
  if (loaded[0] && !loaded.some(({ id }) => id === firstId)) setFirstId(loaded[0].id);
  // Mở từ link trong thông báo mà tin nằm ở trang sau thì tải tiếp tới khi thấy.
  const { hasNextPage, isFetchingNextPage, fetchNextPage, error } = states.query;
  const isBuried =
    openId !== null &&
    loaded.length > 0 &&
    loaded.length < SEARCH_LIMIT &&
    !loaded.some(({ id }) => id === openId);
  const shouldLookFurther = isBuried && hasNextPage && !isFetchingNextPage && !error;
  useEffect(() => {
    if (shouldLookFurther) void fetchNextPage();
  }, [shouldLookFurther, fetchNextPage]);
  /** Vạch đo ở đầu nội dung của tin đang mở. */
  const top = useRef<HTMLSpanElement>(null);
  /** Nơi nhận focus sau khi bấm: tin vừa mở, hoặc dòng vừa quay lại. */
  const focusOn = useRef<string | null>(null);
  const takeFocus = (key: string) => (node: HTMLElement | null) => {
    if (!node || focusOn.current !== key) return;
    focusOn.current = null;
    node.focus();
  };
  const isOpened = loaded.some(({ id }) => id === openId);
  const frame = useRef<HTMLElement>(null);
  const openFrame = (id: string) => (node: HTMLElement | null) => {
    takeFocus(`open-${id}`)(node);
    frame.current = node;
  };
  // Màn hẹp thì khung cao gần hết màn hình: mở tin là đưa cả khung vào vừa tầm mắt.
  useEffect(() => {
    if (isOpened) frame.current?.scrollIntoView({ block: 'nearest' });
  }, [isOpened, openId]);
  const open = (id: string) => {
    focusOn.current = `open-${id}`;
    void setOpenId(id, { history: isOpened ? 'replace' : 'push' });
  };
  return (
    <div
      ref={trackTop}
      className="grid gap-x-6 gap-y-4 xl:h-[max(28rem,calc(100dvh-var(--split-top,12rem)-2rem))] xl:grid-cols-[20rem_minmax(0,1fr)] xl:grid-rows-[auto_minmax(0,1fr)]"
    >
      {tools ? (
        <div
          className={cn(
            'grid min-w-0 items-start gap-2 sm:max-xl:grid-cols-2',
            isOpened && 'max-xl:hidden',
          )}
        >
          {tools}
        </div>
      ) : null}
      <ListStates
        {...states}
        stateClassName={
          tools ? 'xl:col-start-2 xl:row-span-2 xl:row-start-1' : 'xl:col-span-2 xl:row-span-2'
        }
      >
        {(items, more) => {
          const shown =
            items.find(({ id }) => id === openId) ??
            items.find(({ id }) => id === firstId) ??
            items[0]!;
          const groups = groupBy(items);
          const group = groups.find((members) => members.includes(shown)) ?? [shown];
          return (
            <>
              <div
                className={cn(
                  'flex min-w-0 flex-col gap-4 xl:min-h-0',
                  tools && 'xl:row-start-2',
                  isOpened && 'max-xl:hidden',
                )}
              >
                {/* Nút xem thêm nằm trong khung cuộn: lướt gần hết danh sách mới tải tiếp. */}
                <div className={cn(FRAME, 'relative xl:overflow-y-auto xl:overscroll-contain')}>
                  <ul>
                    {groups.map((members) => {
                      const first = members[0]!;
                      return (
                        <li key={first.id} className="border-b border-border last:border-b-0">
                          <button
                            type="button"
                            ref={takeFocus(`row-${first.id}`)}
                            aria-current={members === group || undefined}
                            onClick={() => open(first.id)}
                            className="flex w-full flex-col gap-1 px-4 py-3 text-start -outline-offset-3 transition-colors hover:bg-surface-muted xl:aria-[current]:bg-primary-soft"
                          >
                            {row(first, members)}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {more ? <div className="flex justify-center p-4">{more}</div> : null}
                </div>
              </div>
              <section
                key={shown.id}
                ref={openFrame(shown.id)}
                tabIndex={-1}
                aria-label={nameOf(shown)}
                className={cn(
                  FRAME,
                  'flex min-w-0 flex-col outline-none max-xl:h-[max(26rem,calc(100dvh-6rem-var(--above-bottom-nav,1rem)))] xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:min-h-0',
                  !isOpened && 'max-xl:hidden',
                )}
              >
                <div className="border-b border-border bg-surface px-4 pt-3 pb-1 sm:px-6">
                  <Button
                    variant="ghost"
                    className="-ms-3 self-start xl:hidden"
                    onClick={() => {
                      focusOn.current = `row-${group[0]!.id}`;
                      void setOpenId(null);
                    }}
                  >
                    <ArrowLeft aria-hidden className="size-5 rtl:rotate-180" />
                    {t('inbox.back')}
                  </Button>
                  {head(shown, group, open)}
                </div>
                <div
                  // `relative`: ô ẩn cho trình đọc màn hình phải cuộn cùng khung, không thì nó kéo dài cả trang.
                  // Cuộn được bằng bàn phím cả khi bên trong không có nút nào.
                  role="group"
                  aria-label={nameOf(shown)}
                  tabIndex={0}
                  className="relative flex min-h-0 flex-1 flex-col gap-5 px-4 py-5 -outline-offset-3 sm:px-6 overflow-y-auto overscroll-contain"
                >
                  <span
                    ref={top}
                    aria-hidden
                    className="pointer-events-none absolute start-0 top-0 h-40 max-h-full w-px"
                  />
                  {children(shown)}
                </div>
                {foot ? (
                  <div className="relative border-t border-border bg-surface px-4 py-3 sm:px-6">
                    <WithBackToStart top={top}>{foot(shown)}</WithBackToStart>
                  </div>
                ) : null}
              </section>
            </>
          );
        }}
      </ListStates>
    </div>
  );
}
