'use client';

import type { SavedSearch } from '@homes/shared';
import { Search, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { AccountError } from '@/components/common/account-error';
import { FRAME, LIST_ROW } from '@/components/common/frame';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { describeFilters } from '../describe-filters';
import { useMarkSearchViewed, useRemoveSearch, useSavedSearches } from '../hooks';
import { serializeSearch } from '../search-params';
import { SearchEmailToggle } from './search-email-toggle';

function SavedSearchRow({ search }: { search: SavedSearch }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const markViewed = useMarkSearchViewed(search.id);
  const remove = useRemoveSearch(search.id);
  const name = describeFilters(t, search.filters);
  return (
    <li className={cn(LIST_ROW, 'flex flex-wrap items-center justify-between gap-x-4 py-3')}>
      <AppLink
        href={toPath(serializeSearch(routes.homes, search.filters))}
        onClick={() => markViewed.mutate()}
        className="group/search flex min-h-11 min-w-0 flex-1 basis-60 items-center gap-x-4"
      >
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-text-muted"
        >
          <Search className="size-5" />
        </span>
        <span className="min-w-0 font-semibold break-words underline-offset-4 group-hover/search:underline">
          {name}
        </span>
        {search.newCount > 0 ? (
          <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-tiny font-medium text-primary">
            {t('searches.newHomes', { count: search.newCount })}
          </span>
        ) : null}
      </AppLink>
      <div className="flex items-center gap-1 max-sm:ms-10">
        <SearchEmailToggle search={search} name={name} />
        <Button
          variant="ghost"
          size="icon"
          className="text-text-muted hover:text-danger"
          aria-label={t('searches.remove', { name })}
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(undefined, { onError: () => toast.error(t('searches.removeFailed')) })
          }
        >
          <Trash2 aria-hidden className="size-5" />
        </Button>
      </div>
    </li>
  );
}

export function SavedSearches() {
  const { t } = useTranslation();
  const searches = useSavedSearches();

  if (searches.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-14" />
      </LoadingState>
    );
  }
  if (searches.isError) {
    return <AccountError error={searches.error} onRetry={() => void searches.refetch()} />;
  }
  if (searches.data.length === 0) {
    return <p className={cn(FRAME, 'p-4 text-text-muted sm:px-5')}>{t('searches.empty')}</p>;
  }
  return (
    <ul className={FRAME}>
      {searches.data.map((search) => (
        <SavedSearchRow key={search.id} search={search} />
      ))}
    </ul>
  );
}
