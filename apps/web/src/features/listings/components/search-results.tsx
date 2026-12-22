'use client';

import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useListingsSearch } from '../hooks';
import { SEARCH_VIEWS, searchParsers, toFilters } from '../search-params';
import { ListingCard } from './listing-card';
import { ListingMap } from './listing-map';
import { SearchFilters } from './search-filters';

const GRID = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3';

function ResultsSkeleton() {
  return (
    <div className={GRID}>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-72" />
      ))}
    </div>
  );
}

/** Đủ 4 trạng thái: loading, empty, error, success. */
export function SearchResults() {
  const { t } = useTranslation();
  const [state, setState] = useQueryStates(searchParsers);
  const query = useListingsSearch(toFilters(state));
  const homes = query.data?.pages.flatMap((page) => page.data) ?? [];

  let body;
  if (query.isPending) {
    body = (
      <LoadingState label={t('search.loading')}>
        <ResultsSkeleton />
      </LoadingState>
    );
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
        <div className={cn(query.isPlaceholderData && 'opacity-60')}>
          {state.view === 'map' ? (
            <ListingMap listings={homes} />
          ) : (
            <ul className={GRID}>
              {homes.map((home, index) => (
                <li key={home.id}>
                  <ListingCard listing={home} priority={index < 3} />
                </li>
              ))}
            </ul>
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
