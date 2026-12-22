'use client';

import type { SavedSearch } from '@homes/shared';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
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
    <li className="flex flex-wrap items-center justify-between gap-x-2 py-1">
      <AppLink
        href={toPath(serializeSearch(routes.homes, search.filters))}
        onClick={() => markViewed.mutate()}
        className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-3 gap-y-1 py-2"
      >
        <span className="underline">{name}</span>
        {search.newCount > 0 ? (
          <span className="rounded-full bg-primary-soft px-3 py-1 text-small font-medium">
            {t('searches.newHomes', { count: search.newCount })}
          </span>
        ) : null}
      </AppLink>
      <div className="flex items-center gap-1">
        <SearchEmailToggle search={search} name={name} />
        <Button
          variant="ghost"
          size="icon"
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
    return <p className="text-text-muted">{t('searches.empty')}</p>;
  }
  return (
    <ul className="divide-y divide-border">
      {searches.data.map((search) => (
        <SavedSearchRow key={search.id} search={search} />
      ))}
    </ul>
  );
}
