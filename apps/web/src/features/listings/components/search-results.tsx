'use client';

import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useListingsSearch } from '../hooks';
import { SEARCH_VIEWS, searchParsers, toFilters } from '../search-params';
import { ListingCard } from './listing-card';
import { ListingGrid, ListingGridSkeleton } from './listing-grid';
import { ListingMap } from './listing-map';
import { SearchFilters } from './search-filters';

/** Đủ 4 trạng thái: loading, empty, error, success. */
export function SearchResults() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const query = useListingsSearch(toFilters(state));
  const homes = query.data?.pages.flatMap((page) => page.data) ?? [];

  let body;
  if (query.isPending) {
    body = <ListingGridSkeleton />;
  } else if (query.isError) {
    body = (
      <ErrorState
        title={t('search.errorTitle')}
        description={t('search.errorHint')}
        onRetry={() => void query.refetch()}
      />
    );
  } else if (homes.length === 0) {
    body = <EmptyState title={t('search.emptyTitle')} description={t('search.emptyHint')} />;
  } else {
    body = (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-small text-text-muted" aria-live="polite">
            {t('search.count', { count: homes.length })}
          </p>
          <div role="group" aria-label={t('search.view')} className="flex gap-1">
            {SEARCH_VIEWS.map((view) => (
              <Button
                key={view}
                variant={state.view === view ? 'secondary' : 'ghost'}
                aria-pressed={state.view === view}
                onClick={() => void setState({ view })}
              >
                {t(`search.${view}`)}
              </Button>
            ))}
          </div>
        </div>
        <div
          aria-busy={query.isPlaceholderData}
          className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
        >
          {state.view === 'map' ? (
            <ListingMap listings={homes} />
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
        {query.hasNextPage ? (
          <Button
            variant="secondary"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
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
