'use client';

import { estimateHomeCost, LISTING_SORTS } from '@homes/shared';
import { useQueryState, useQueryStates } from 'nuqs';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useHomeSearch } from '../hooks';
import { hiddenHomes, seenHomes } from '../local-homes';
import { MAP_LIMIT } from '../queries';
import { SEARCH_VIEWS, searchParsers, toFilters } from '../search-params';
import { EmptySearch } from './empty-search';
import { HideButton } from './hide-button';
import { ListingCard } from './listing-card';
import { ListingGrid, ListingGridSkeleton } from './listing-grid';
import { ListingMap } from './listing-map';
import { SearchFilters } from './search-filters';

function SortSelect() {
  const { t } = useTranslation();
  const id = useId();
  const [sort, setSort] = useQueryState('sort', searchParsers.sort);
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-small text-text-muted max-sm:sr-only">
        {t('filters.sort')}
      </label>
      <Select
        id={id}
        shape="pill"
        value={sort}
        onValueChange={(value) => void setSort(value)}
        options={LISTING_SORTS.map((value) => ({ value, label: t(`filters.sorts.${value}`) }))}
      />
    </div>
  );
}

/** Đủ 4 trạng thái: loading, empty, error, success. */
export function SearchResults() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const { bbox, view } = state;
  const filters = toFilters(state);
  const search = useHomeSearch(filters, bbox);
  const hiddenIds = hiddenHomes.useIds();
  const seenIds = seenHomes.useIds();
  const [isShowingHidden, setIsShowingHidden] = useState(false);
  const found = search.homes;
  const isHidden = (id: string) => hiddenIds.includes(id);
  const hiddenCount = found?.filter(({ id }) => isHidden(id)).length ?? 0;
  const homes = isShowingHidden ? found : found?.filter(({ id }) => !isHidden(id));

  let body;
  if (search.isError) {
    body = (
      <ErrorState
        title={t('search.errorTitle')}
        description={t('search.errorHint')}
        onRetry={search.refetch}
      />
    );
  } else if (!homes || !found) {
    body = <ListingGridSkeleton />;
  } else if (found.length === 0 && !(bbox && view === 'map')) {
    // Đang xem một vùng bản đồ thì vẫn giữ bản đồ, để dời sang chỗ khác.
    body = <EmptySearch />;
  } else {
    body = (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-text-muted" aria-live="polite">
              {bbox && found.length === 0
                ? t('map.empty')
                : bbox && found.length >= MAP_LIMIT
                  ? t('map.limit', { count: homes.length })
                  : t(bbox ? 'map.count' : 'search.count', { count: homes.length })}
            </p>
            {hiddenCount > 0 ? (
              <Button
                variant="ghost"
                className="-mx-3 px-3"
                onClick={() => setIsShowingHidden(!isShowingHidden)}
              >
                {t(isShowingHidden ? 'hidden.collapse' : 'hidden.show', { count: hiddenCount })}
              </Button>
            ) : null}
            {bbox ? (
              <Button variant="secondary" onClick={() => void setState({ bbox: null })}>
                {t('map.showAll')}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {view === 'list' ? <SortSelect /> : null}
            <div role="group" aria-label={t('search.view')} className="flex gap-1">
              {SEARCH_VIEWS.map((option) => (
                <Button
                  key={option}
                  variant={view === option ? 'secondary' : 'ghost'}
                  aria-pressed={view === option}
                  onClick={() => void setState({ view: option })}
                >
                  {t(`search.${option}`)}
                </Button>
              ))}
            </div>
          </div>
        </div>
        <div
          aria-busy={search.isStale}
          className={cn('transition-opacity', search.isStale && 'opacity-60')}
        >
          {view === 'map' ? (
            <ListingMap
              listings={homes}
              bbox={bbox}
              // Tìm theo vùng thay cho tìm theo tên nơi, nếu không vùng ngoài thành phố luôn trống.
              onMove={(next) => void setState({ bbox: next, city: null, state: null, zip: null })}
            />
          ) : (
            <ListingGrid>
              {homes.map((home, index) => (
                <li key={home.id}>
                  <ListingCard
                    listing={home}
                    priority={index < 3}
                    onPhoto={
                      <>
                        {isHidden(home.id) || seenIds.includes(home.id) ? (
                          <span className="rounded-full bg-surface px-2.5 py-1 text-tiny font-medium text-text">
                            {t(isHidden(home.id) ? 'hidden.badge' : 'recent.seen')}
                          </span>
                        ) : null}
                        <HideButton listing={home} isHidden={isHidden(home.id)} />
                      </>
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
          )}
        </div>
        {search.more ? (
          <Button
            variant="secondary"
            loading={search.more.isLoading}
            onClick={search.more.load}
            className="self-center"
          >
            {t('search.loadMore')}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <SearchFilters />
      {body}
    </div>
  );
}
