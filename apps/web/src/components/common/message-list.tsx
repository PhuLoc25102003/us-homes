'use client';

import { ArrowLeft, ArrowUp, PanelRightClose, PanelRightOpen } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTitle, DialogTrigger, SheetContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { readSideHidden, rememberSideHidden } from '@/lib/side-panel';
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
  /** Các mã mở được dòng này từ URL, mã đầu là mã sẽ ghi lên URL. Mặc định là `id`. */
  idsOf?: (item: T) => string[];
  /** Tin trên URL chưa có trong danh sách thì tải tiếp để tìm. Tắt khi nơi gọi tự lấy tin đó. */
  looksFurther?: boolean;
  /** Tên của tin đang mở, cho trình đọc màn hình. */
  nameOf: (item: T) => string;
  /** Vài dòng tóm tắt, nằm trong một nút. */
  row: (item: T) => ReactNode;
  /** Tên và căn nhà của tin đang mở. Đứng yên khi nội dung cuộn. */
  head: (item: T) => ReactNode;
  /** Ô nhập hay hàng nút trả lời. Đứng yên ở đáy khi nội dung cuộn. */
  foot?: (item: T) => ReactNode;
  /** Thông tin đi kèm: cột thứ ba khi đủ rộng, hẹp hơn thì mở bằng nút ở đầu cuộc trò chuyện. */
  side?: {
    label: string;
    hideLabel: string;
    /** Người này đã ẩn cột ở lần trước: đọc từ cookie ở server. */
    isHiddenAtFirst: boolean;
    content: (item: T) => ReactNode;
  };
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

/**
 * Về đầu cuộc trò chuyện. Chỉ hiện khi đã lướt qua khỏi đầu một đoạn. Nổi ở mép trên của khung, nên không
 * che lời mới nhất. `top` là vạch đo ở đầu nội dung.
 */
function BackToStart({ top }: { top: RefObject<HTMLElement | null> }) {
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
  if (!isFar) return null;
  return (
    <div className="relative z-10 h-0">
      <Button
        variant="secondary"
        size="icon"
        aria-label={t('reply.toStart')}
        title={t('reply.toStart')}
        onClick={goToStart}
        className="absolute inset-x-0 top-3 mx-auto border-border shadow-md"
      >
        <ArrowUp aria-hidden className="size-5" />
      </Button>
    </div>
  );
}

interface PaneProps {
  label: string;
  /** Nút quay lại, trên màn hẹp. */
  back?: ReactNode;
  head: ReactNode;
  /** Nút ở cuối hàng đầu. */
  action?: ReactNode;
  foot?: ReactNode;
  className?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}

/** Khung của một cuộc trò chuyện: đầu và ô trả lời đứng yên, chỉ các lời ở giữa cuộn. */
export function MessagePane({
  label,
  back,
  head,
  action,
  foot,
  className,
  ref,
  children,
}: PaneProps) {
  /** Vạch đo ở đầu nội dung. */
  const top = useRef<HTMLSpanElement>(null);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label={label}
      className={cn(FRAME, 'flex min-w-0 flex-col outline-none', className)}
    >
      <div className="flex items-start gap-2 border-b border-border bg-surface px-4 py-2 sm:px-6">
        {back}
        <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">{head}</div>
        {action}
      </div>
      {foot ? <BackToStart top={top} /> : null}
      <div
        // `relative`: ô ẩn cho trình đọc màn hình phải cuộn cùng khung, không thì nó kéo dài cả trang.
        // Cuộn được bằng bàn phím cả khi bên trong không có nút nào.
        role="group"
        aria-label={label}
        tabIndex={0}
        className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain scrollbar-gutter-stable quiet-scrollbar px-4 py-5 -outline-offset-3 sm:px-6"
      >
        <span
          ref={top}
          aria-hidden
          className="pointer-events-none absolute start-0 top-0 h-40 max-h-full w-px"
        />
        {children}
      </div>
      {foot ? (
        <div className="border-t border-border bg-surface px-4 py-3 sm:px-6">{foot}</div>
      ) : null}
    </section>
  );
}

/**
 * Hộp thư cao cố định: danh sách gọn, tin đang mở, và cột thông tin đi kèm nếu có `side`, mỗi bên cuộn
 * riêng. Màn hẹp chỉ hiện danh sách hoặc tin đang mở, tin đang mở vẫn cuộn trong khung nên tên khách và ô
 * trả lời luôn ở đó. Tin đang mở nằm trên URL nên nút Back của trình duyệt quay lại danh sách.
 */
export function MessageSplit<T extends { id: string }>({
  tools,
  idsOf = ({ id }) => [id],
  looksFurther = true,
  nameOf,
  row,
  head,
  foot,
  side,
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
  const isOpen = (item: T) => openId !== null && idsOf(item).includes(openId);
  // Mở từ link trong thông báo mà tin nằm ở trang sau thì tải tiếp tới khi thấy.
  const { hasNextPage, isFetchingNextPage, fetchNextPage, error } = states.query;
  const isBuried =
    looksFurther &&
    openId !== null &&
    loaded.length > 0 &&
    loaded.length < SEARCH_LIMIT &&
    !loaded.some(isOpen);
  const shouldLookFurther = isBuried && hasNextPage && !isFetchingNextPage && !error;
  useEffect(() => {
    if (shouldLookFurther) void fetchNextPage();
  }, [shouldLookFurther, fetchNextPage]);
  /** Nơi nhận focus sau khi bấm: tin vừa mở, hoặc dòng vừa quay lại. */
  const focusOn = useRef<string | null>(null);
  const takeFocus = (key: string) => (node: HTMLElement | null) => {
    if (!node || focusOn.current !== key) return;
    focusOn.current = null;
    node.focus();
  };
  const isOpened = loaded.some(isOpen);
  /** Tin đang mở ngăn thông tin. Mở tin khác thì ngăn đóng lại. */
  const [sideOf, setSideOf] = useState<string | null>(null);
  /** Màn rộng: cột thông tin đang ẩn, nhường chỗ cho cuộc trò chuyện. */
  const [isSideHidden, setIsSideHidden] = useState(() =>
    typeof document === 'undefined' ? (side?.isHiddenAtFirst ?? false) : readSideHidden(),
  );
  const toggleSide = (isHidden: boolean) => {
    setIsSideHidden(isHidden);
    rememberSideHidden(isHidden);
  };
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
    setSideOf(null);
    focusOn.current = `open-${loaded.find((item) => idsOf(item).includes(id))?.id ?? id}`;
    void setOpenId(id, { history: isOpened ? 'replace' : 'push' });
  };
  return (
    <div
      ref={trackTop}
      className={cn(
        'grid gap-x-6 gap-y-4 xl:h-[max(28rem,calc(100dvh-var(--split-top,12rem)-2rem))] xl:grid-cols-[20rem_minmax(0,1fr)] xl:grid-rows-[auto_minmax(0,1fr)]',
        // Cột thứ ba khép về 0 chứ không bỏ hẳn, để bề ngang trượt mượt; lề âm nuốt khoảng hở còn lại.
        side && '2xl:transition-[grid-template-columns,margin] 2xl:duration-400 2xl:ease-out',
        side &&
          (isSideHidden
            ? '2xl:-me-6 2xl:grid-cols-[20rem_minmax(0,1fr)_0rem]'
            : '2xl:grid-cols-[20rem_minmax(0,1fr)_20rem]'),
      )}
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
          tools
            ? '-col-end-1 xl:col-start-2 xl:row-span-2 xl:row-start-1'
            : 'col-span-full xl:row-span-2'
        }
      >
        {(items, more) => {
          const shown = items.find(isOpen) ?? items.find(({ id }) => id === firstId) ?? items[0]!;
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
                <div
                  className={cn(
                    FRAME,
                    'relative xl:overflow-y-auto xl:overscroll-contain quiet-scrollbar xl:scrollbar-gutter-stable',
                  )}
                >
                  <ul>
                    {items.map((item) => (
                      <li key={item.id} className="border-b border-border last:border-b-0">
                        <button
                          type="button"
                          ref={takeFocus(`row-${item.id}`)}
                          aria-current={item === shown || undefined}
                          onClick={() => open(idsOf(item)[0] ?? item.id)}
                          className="flex w-full flex-col gap-1 px-4 py-3 text-start -outline-offset-3 transition-colors hover:bg-surface-muted xl:aria-[current]:bg-primary-soft"
                        >
                          {row(item)}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {more ? <div className="flex justify-center p-4">{more}</div> : null}
                </div>
              </div>
              <MessagePane
                key={shown.id}
                ref={openFrame(shown.id)}
                label={nameOf(shown)}
                className={cn(
                  'max-xl:h-[max(26rem,calc(100dvh-6rem-var(--above-bottom-nav,1rem)))] xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:min-h-0',
                  !isOpened && 'max-xl:hidden',
                )}
                back={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('inbox.back')}
                    className="-ms-3 shrink-0 xl:hidden"
                    onClick={() => {
                      focusOn.current = `row-${shown.id}`;
                      void setOpenId(null);
                    }}
                  >
                    <ArrowLeft aria-hidden className="size-5 rtl:rotate-180" />
                  </Button>
                }
                head={head(shown)}
                action={
                  side ? (
                    <>
                      <Dialog
                        open={sideOf === shown.id}
                        onOpenChange={(isOpening) => setSideOf(isOpening ? shown.id : null)}
                      >
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={side.label}
                            title={side.label}
                            className="shrink-0 text-text-muted 2xl:hidden"
                          >
                            <PanelRightOpen aria-hidden className="size-5 rtl:-scale-x-100" />
                          </Button>
                        </DialogTrigger>
                        <SheetContent className="p-5 sm:p-6">
                          <DialogTitle className="sr-only">{side.label}</DialogTitle>
                          {side.content(shown)}
                        </SheetContent>
                      </Dialog>
                      {/* Màn rộng: cùng một nút vừa mở vừa đóng cột bên cạnh, không đặt đè lên thẻ khách. */}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={isSideHidden ? side.label : side.hideLabel}
                        title={isSideHidden ? side.label : side.hideLabel}
                        aria-expanded={!isSideHidden}
                        className="shrink-0 text-text-muted max-2xl:hidden"
                        onClick={() => toggleSide(!isSideHidden)}
                      >
                        <span aria-hidden className="grid *:[grid-area:1/1] rtl:-scale-x-100">
                          <PanelRightOpen
                            className={cn(
                              'size-5 transition-opacity duration-300',
                              !isSideHidden && 'opacity-0',
                            )}
                          />
                          <PanelRightClose
                            className={cn(
                              'size-5 transition-opacity duration-300',
                              isSideHidden && 'opacity-0',
                            )}
                          />
                        </span>
                      </Button>
                    </>
                  ) : null
                }
                foot={foot?.(shown)}
              >
                {children(shown)}
              </MessagePane>
              {side ? (
                <section
                  key={`side-${shown.id}`}
                  aria-label={side.label}
                  tabIndex={0}
                  className={cn(
                    FRAME,
                    'relative overflow-y-auto overscroll-contain scrollbar-gutter-stable quiet-scrollbar p-5 -outline-offset-3 max-2xl:hidden 2xl:col-start-3 2xl:row-span-2 2xl:row-start-1 2xl:min-h-0',
                    // Giữ nguyên bề ngang và ghim vào mép cuối, nên chữ trong cột không xô lúc trượt.
                    'w-80 justify-self-end transition-[opacity,translate,visibility] duration-400 ease-out',
                    // Ẩn chứ không gỡ, để ghi chú đang viết dở còn nguyên.
                    isSideHidden && 'invisible translate-x-8 opacity-0 rtl:-translate-x-8',
                  )}
                >
                  {side.content(shown)}
                </section>
              ) : null}
            </>
          );
        }}
      </ListStates>
    </div>
  );
}
