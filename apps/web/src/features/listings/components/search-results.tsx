'use client';

import {
  estimateHomeCost,
  LISTING_SORTS,
  type ListingCard as Home,
  type ListingFilters,
} from '@homes/shared';
import { List, LocateFixed, Map as MapIcon, X } from 'lucide-react';
import { useQueryState, useQueryStates } from 'nuqs';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadMore } from '@/components/common/load-more';
import { ErrorState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsWide } from '@/lib/use-is-wide';
import { cn, formatNumber } from '@/lib/utils';
import { useBoundary, useHomeCount, useHomeSearch, useRememberSearch } from '../hooks';
import { seenHomes } from '../local-homes';
import { homeMoves, moveMap, moves, useIsMapMoving } from '../map-motion';
import { formatPlace } from '../place';
import { searchParsers, toFilters, toPlace } from '../search-params';
import { EmptySearch } from './empty-search';
import { ListingCard } from './listing-card';
import { ListingGrid, ListingGridSkeleton } from './listing-grid';
import { ListingMap } from './listing-map';
import { AppliedFilters, ClearFilters, SearchFilters } from './search-filters';

function SortSelect() {
  const { t } = useTranslation();
  const id = useId();
  const [sort, setSort] = useQueryState('sort', searchParsers.sort);
  return (
    <div className="flex min-w-0 items-center">
      <label htmlFor={id} className="sr-only">
        {t('filters.sort')}
      </label>
      <Select
        id={id}
        shape="pill"
        className="min-w-0"
        value={sort}
        onValueChange={(value) => void setSort(value)}
        options={LISTING_SORTS.map((value) => ({ value, label: t(`filters.sorts.${value}`) }))}
      />
    </div>
  );
}

/** Màn rộng: tắt, mở bản đồ cạnh danh sách. */
function MapToggle() {
  const { t } = useTranslation();
  const [view, setView] = useQueryState('view', searchParsers.view);
  const isList = view === 'list';
  return (
    <Button
      variant="secondary"
      className="shrink-0 max-lg:hidden"
      onClick={() => void moveMap(() => void setView(isList ? null : 'list'))}
    >
      <MapIcon aria-hidden className="size-4" />
      {t(isList ? 'search.showMap' : 'search.hideMap')}
    </Button>
  );
}

/** Màn hẹp: nút nổi đổi qua lại giữa danh sách và bản đồ. */
function ViewSwitch() {
  const { t } = useTranslation();
  const [view, setView] = useQueryState('view', searchParsers.view);
  const isMap = view === 'map';
  const Icon = isMap ? List : MapIcon;
  return (
    <Button
      className="fixed bottom-4 left-1/2 z-20 -translate-x-1/2 px-6 shadow-md lg:hidden"
      {...moves('search-switch')}
      onClick={() =>
        void moveMap(() => {
          void setView(isMap ? null : 'map');
          window.scrollTo({ top: 0 });
        })
      }
    >
      <Icon aria-hidden className="size-5" />
      {t(isMap ? 'search.list' : 'search.map')}
    </Button>
  );
}

/** Khung chờ cùng hình với trang thật: thanh lọc, chỗ của bản đồ, danh sách. */
export function SearchSkeleton({ title }: { title: string }) {
  return (
    <>
      <div className={BAR}>
        <Skeleton className="h-11 flex-1 rounded-full lg:max-w-96" />
        <Skeleton className="h-11 w-28 rounded-full" />
      </div>
      <div className={SPLIT}>
        <div className={LIST_PANE}>
          <h1 className={TITLE}>{title}</h1>
          <ListingGridSkeleton />
        </div>
        <Skeleton className={cn(MAP_PANE, 'rounded-none max-lg:hidden')} />
      </div>
    </>
  );
}

/** Thanh lọc cao 60 px, dính ngay dưới header (68 px, màn rộng 76 px). `top` và chiều cao bản đồ tính theo đó. */
const BAR =
  'sticky top-17 z-20 flex h-15 items-center gap-2 border-b border-border bg-surface px-4 *:min-w-0 *:first:flex-1 lg:top-19 lg:px-6';
const SPLIT = 'lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] xl:grid-cols-[minmax(0,1fr)_42rem]';
const LIST_PANE = 'flex min-w-0 flex-col gap-4 px-4 pt-5 pb-24 lg:px-6 lg:pb-10';
/** Số nhà, sắp xếp, tắt bật bản đồ. Màn rộng thì dính dưới thanh lọc, cuộn tới đâu cũng bấm được. */
const TOOLS =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:sticky lg:top-34 lg:z-10 lg:-mx-6 lg:bg-bg lg:px-6 lg:py-2 lg:-my-2';
/** Màn rộng: bản đồ bên trái, dính lại khi danh sách cuộn. Màn hẹp: kín phần dưới thanh lọc. */
const MAP_PANE =
  'h-[calc(100dvh-8rem)] min-h-80 lg:sticky lg:top-34 lg:order-first lg:h-[calc(100dvh-8.5rem)]';
/**
 * Bản đồ đang tắt: giữ nguyên cỡ và nằm ngoài dòng chảy của trang, nên bật lại là có ngay. Cỡ mà đổi
 * thì MapLibre phải vẽ lại.
 */
const MAP_AWAY =
  'invisible fixed start-0 top-32 w-full lg:fixed lg:w-[calc(100%-25rem)] xl:w-[calc(100%-42rem)]';
const TITLE = 'font-display text-h1 font-light text-balance';

/** Tách riêng để chỉ vào một thẻ thì các thẻ khác không phải vẽ lại. */
function HomeCards({
  homes,
  seenIds,
  filters,
  isStale,
  onPoint,
}: {
  homes: Home[];
  seenIds: string[];
  filters: ListingFilters;
  isStale: boolean;
  onPoint: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <div aria-busy={isStale} className={cn('transition-opacity', isStale && 'opacity-60')}>
      <ListingGrid>
        {homes.map((home, index) => (
          <li
            key={home.id}
            {...homeMoves(home.id)}
            // Nhận focus thì không nằm khuất dưới hàng dính.
            className="lg:scroll-mt-32"
            onMouseEnter={() => onPoint(home.id)}
            onMouseLeave={() => onPoint(null)}
            onFocus={() => onPoint(home.id)}
            onBlur={() => onPoint(null)}
          >
            <ListingCard
              listing={home}
              priority={index < 2}
              onPhoto={
                seenIds.includes(home.id) ? (
                  <span className="rounded-full bg-surface px-2.5 py-1 text-tiny font-medium text-text">
                    {t('recent.seen')}
                  </span>
                ) : null
              }
              monthlyUsd={
                filters.maxMonthly === undefined
                  ? undefined
                  : estimateHomeCost(home, { downUsd: filters.downUsd }).monthlyUsd
              }
            />
          </li>
        ))}
      </ListingGrid>
    </div>
  );
}

/** Đủ 4 trạng thái: loading, empty, error, success. */
export function SearchResults() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const { bbox, view } = state;
  const filters = toFilters(state);
  const isWide = useIsWide();
  const hasMap = isWide ? view !== 'list' : view === 'map';
  const isMoving = useIsMapMoving();
  const search = useHomeSearch(filters, bbox, hasMap);
  const total = useHomeCount(filters, bbox);
  const boundary = useBoundary(filters, hasMap);
  useRememberSearch(filters);
  const seenIds = seenHomes.useIds();
  const { homes, pins } = search;
  const placeName = formatPlace(toPlace(state));
  /** Căn đang được chỉ tới trong danh sách, để bản đồ làm nổi giá của nó. */
  const [pointedId, setPointedId] = useState<string | null>(null);
  /** Bản đồ dựng rất nặng: đã mở một lần thì giữ lại, tắt chỉ là ẩn đi. */
  const [isBuilt, setIsBuilt] = useState(false);
  if (!isBuilt && hasMap && homes && !isMoving) setIsBuilt(true);
  const isEmpty = homes?.length === 0;
  const count = total ?? homes?.length;
  /**
   * Màn hẹp đang xem bản đồ: không dựng danh sách ở dưới, và số nhà nằm trên bản đồ, để có nhà hay
   * không thì bản đồ vẫn đứng yên một chỗ.
   */
  const isMapOnly = view === 'map' && !isWide && !search.isError;
  const isCut = total !== undefined && total > pins.length;
  const shownText = isCut
    ? t('map.shown', { shown: formatNumber(pins.length), total: formatNumber(total) })
    : null;
  let countText = null;
  if (bbox && isEmpty) countText = t('map.empty');
  else if (count !== undefined) countText = t(bbox ? 'map.count' : 'search.count', { count });

  let body;
  if (isMapOnly) {
    body = null;
  } else if (search.isError) {
    body = (
      <ErrorState
        title={t('search.errorTitle')}
        description={t('search.errorHint')}
        onRetry={search.refetch}
      />
    );
  } else if (!homes) {
    body = <ListingGridSkeleton />;
  } else if (isEmpty) {
    body = <EmptySearch />;
  } else {
    body = (
      <>
        <HomeCards
          homes={homes}
          seenIds={seenIds}
          filters={filters}
          isStale={search.isStale}
          onPoint={setPointedId}
        />
        {search.more ? (
          <LoadMore
            isLoading={search.more.isLoading}
            isError={search.more.isError}
            onLoad={search.more.load}
          >
            {t('search.loadMore')}
          </LoadMore>
        ) : null}
      </>
    );
  }

  return (
    <>
      <div className={BAR} {...moves('search-bar')}>
        <SearchFilters />
      </div>
      <div className={view === 'list' ? undefined : SPLIT}>
        {isMapOnly ? <h1 className="sr-only">{t('search.title')}</h1> : null}
        <div className={cn(LIST_PANE, isMapOnly && 'max-lg:hidden')}>
          <h1 {...moves('search-heading')} className={cn(TITLE, '-mb-4 self-start')}>
            {t('search.title')}
          </h1>
          <div className={TOOLS} {...moves('search-tools')}>
            <div {...moves('search-title')} className="flex min-h-11 items-center">
              <p className="font-semibold" aria-live="polite">
                {countText}
              </p>
              <ClearFilters />
            </div>
            <div {...moves('search-actions')} className="flex min-w-0 items-center gap-2">
              <SortSelect />
              <MapToggle />
            </div>
          </div>
          <AppliedFilters />
          <div className="flex flex-col gap-6">{body}</div>
        </div>
        <div
          {...moves('search-map')}
          // Có nền để lúc trượt vào, bản đồ chưa tải xong cũng không lộ danh sách phía sau.
          className={cn(
            MAP_PANE,
            'bg-surface-muted',
            view === 'list' && (isBuilt ? MAP_AWAY : 'hidden'),
            // Trước khi có JS chưa biết màn rộng hay hẹp, nên phải để CSS chọn.
            view === 'split' &&
              (isBuilt
                ? 'max-lg:invisible max-lg:fixed max-lg:start-0 max-lg:top-32 max-lg:w-full'
                : 'max-lg:hidden'),
          )}
        >
          {isBuilt && homes ? (
            <ListingMap
              listings={pins}
              bbox={bbox}
              boundary={boundary}
              pointedId={hasMap ? pointedId : null}
              seenIds={seenIds}
              className="h-full rounded-none border-0"
              onMove={(next) => void setState({ bbox: next })}
            >
              {/* Chừa đúng chỗ của nút căn giữa, nên câu dài hay ngắn thì nút vẫn ở nguyên. */}
              <div className="pointer-events-none! max-lg:w-[calc(100%-3.25rem)]">
                {shownText || isMapOnly ? (
                  <div
                    className={cn(
                      'pointer-events-auto w-fit rounded-xl bg-surface px-4 py-2.5 text-text shadow-md transition-opacity',
                      search.isStale && 'opacity-70',
                    )}
                  >
                    <p
                      className="text-small font-semibold"
                      aria-live={isMapOnly ? 'polite' : undefined}
                    >
                      {shownText ?? countText}
                    </p>
                    {isMapOnly && isEmpty ? <ClearFilters hasMapReset /> : null}
                  </div>
                ) : null}
              </div>
              {bbox ? (
                <>
                  <Button
                    className="ms-auto shadow-md max-lg:size-11 max-lg:p-0"
                    onClick={() => void setState({ bbox: null })}
                  >
                    <LocateFixed aria-hidden className="size-5 lg:size-4" />
                    <span className="max-lg:sr-only">{t('map.recenter')}</span>
                  </Button>
                  {placeName ? (
                    <Button
                      variant="secondary"
                      className="shadow-md"
                      onClick={() => void setState({ city: null, state: null, zip: null })}
                    >
                      {t('map.outside', { place: placeName })}
                      <X aria-hidden className="size-4" />
                    </Button>
                  ) : null}
                </>
              ) : null}
            </ListingMap>
          ) : (
            <Skeleton className="size-full rounded-none" />
          )}
        </div>
      </div>
      <ViewSwitch />
    </>
  );
}
