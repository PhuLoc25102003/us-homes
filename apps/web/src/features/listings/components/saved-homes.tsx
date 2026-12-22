'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, ErrorState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useSavedHomes } from '../hooks';
import { ListingCard } from './listing-card';
import { ListingGrid, ListingGridSkeleton } from './listing-grid';

export function SavedHomes() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const saved = useSavedHomes();

  if (saved.isPending) {
    return <ListingGridSkeleton count={3} />;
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
            <AppLink href={toPath(routes.homes)}>{t('saved.browse')}</AppLink>
          </Button>
        }
      />
    );
  }
  return (
    <ListingGrid>
      {saved.data.map((home) => (
        <li key={home.id}>
          <ListingCard listing={home} />
        </li>
      ))}
    </ListingGrid>
  );
}
