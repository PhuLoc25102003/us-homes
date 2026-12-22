'use client';

import { LISTING_SORTS } from '@homes/shared';
import { useQueryState, useQueryStates } from 'nuqs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { cn } from '@/lib/utils';
import { useHomeSearch } from '../hooks';
import { MAP_LIMIT } from '../queries';
import { NO_FILTERS, SEARCH_VIEWS, searchParsers, toFilters } from '../search-params';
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
      <label htmlFor={id} className="text-small text-text-muted">
        {t('filters.sort')}
      </label>
      <NativeSelect
        id={id}
        value={sort}
        onChange={(event) =>
          void setSort(LISTING_SORTS.find((option) => option === event.target.value) ?? null)
        }
      >
        {LISTING_SORTS.map((option) => (
          <option key={option} value={option}>
            {t(`filters.sorts.${option}`)}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}

/** Đủ 4 trạng thái: loading, empty, error, success. */
export function SearchResults() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const { bbox, view } = state;
  const search = useHomeSearch(toFilters(state), bbox);
  const { homes } = search;

  let body;
  if (search.isError) {
    body = (
      <ErrorState
        title={t('search.errorTitle')}
        description={t('search.errorHint')}
        onRetry={search.refetch}
      />
    );
  } else if (!homes) {
    body = <ListingGridSkeleton />;
  } else if (homes.length === 0 && !(bbox && view === 'map')) {
    // Đang xem một vùng bản đồ thì vẫn giữ bản đồ, để dời sang chỗ khác.
    body = (
      <EmptyState
        title={t('search.emptyTitle')}
        description={t('search.emptyHint')}
        action={
          <Button variant="secondary" onClick={() => void setState(NO_FILTERS)}>
            {t('filters.reset')}
          </Button>
        }
      />
    );
  } else {
    body = (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-text-muted" aria-live="polite">
              {bbox && homes.length === 0
                ? t('map.empty')
                : bbox && homes.length >= MAP_LIMIT
                  ? t('map.limit', { count: homes.length })
                  : t(bbox ? 'map.count' : 'search.count', { count: homes.length })}
            </p>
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
                  <ListingCard listing={home} priority={index < 3} />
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
