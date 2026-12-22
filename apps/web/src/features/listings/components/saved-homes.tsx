'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useSavedHomes } from '../hooks';
import { ListingCard } from './listing-card';

export function SavedHomes() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const saved = useSavedHomes();

  if (saved.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-72" />
          ))}
        </div>
      </LoadingState>
    );
  }
  if (saved.isError) {
    return (
      <ErrorState
        title={t('errors.title')}
        description={t('errors.hint')}
        onRetry={() => void saved.refetch()}
      />
    );
  }
  if (saved.data.length === 0) {
    return (
      <EmptyState
        title={t('saved.emptyTitle')}
        description={t('saved.emptyHint')}
        action={
          <Button asChild>
            <Link href={toPath(routes.homes)}>{t('saved.browse')}</Link>
          </Button>
        }
      />
    );
  }
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {saved.data.map((home) => (
        <li key={home.id}>
          <ListingCard listing={home} />
        </li>
      ))}
    </ul>
  );
}
