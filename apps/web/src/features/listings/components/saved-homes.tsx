'use client';

import { useQueryState } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { compareParser, MIN_COMPARED } from '../compare';
import { useSavedHomes } from '../hooks';
import { CompareBar, CompareCheckbox } from './compare-picker';
import { HomeNote } from './home-note';
import { ListingCard } from './listing-card';
import { ListingGrid, ListingGridSkeleton } from './listing-grid';
import { PriceEmailToggle } from './price-email-toggle';

/** `canCompare` theo cờ `compareHomes`. */
export function SavedHomes({ canCompare }: { canCompare: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const saved = useSavedHomes();
  const [onUrl, setPicked] = useQueryState('homes', compareParser);

  if (saved.isPending) {
    return <ListingGridSkeleton count={3} />;
  }
  if (saved.isError) {
    return <AccountError error={saved.error} onRetry={() => void saved.refetch()} />;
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
  // Nhà vừa bỏ lưu có thể còn trên URL.
  const picked = onUrl.filter((id) => saved.data.some((home) => home.id === id));
  const showCompare = canCompare && saved.data.length >= MIN_COMPARED;
  return (
    <div className="flex flex-col gap-3">
      <PriceEmailToggle />
      <ListingGrid>
        {saved.data.map((home) => (
          <li key={home.id} className="flex flex-col gap-1">
            <ListingCard listing={home} />
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              {showCompare ? (
                <CompareCheckbox home={home} picked={picked} onChange={setPicked} />
              ) : null}
              <HomeNote home={home} />
            </div>
          </li>
        ))}
      </ListingGrid>
      {showCompare ? <CompareBar picked={picked} onClear={() => setPicked(null)} /> : null}
    </div>
  );
}
