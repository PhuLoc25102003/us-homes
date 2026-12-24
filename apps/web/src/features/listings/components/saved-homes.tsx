'use client';

import { Users } from 'lucide-react';
import { useQueryState } from 'nuqs';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { compareParser, MAX_COMPARED, MIN_COMPARED, serializeCompared } from '../compare';
import { useSavedHomes } from '../hooks';
import { CompareBar, CompareToggle } from './compare-picker';
import { HomeNote } from './home-note';
import { ListingCard } from './listing-card';
import { INNER_CARD, ListingGrid, ListingGridSkeleton, ListingWithActions } from './listing-grid';
import { PriceEmailToggle } from './price-email-toggle';
import { VisitLink } from './visit-link';

/** `canCompare` theo cờ `compareHomes`. */
export function SavedHomes({ canCompare }: { canCompare: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const saved = useSavedHomes();
  const [onUrl, setPicked] = useQueryState('homes', compareParser);

  const together = (
    <Button asChild variant="secondary">
      <AppLink href={toPath(routes.searchTogether)}>
        <Users aria-hidden className="size-5" />
        {t('together.open')}
      </AppLink>
    </Button>
  );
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
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <AppLink href={toPath(routes.homes)}>{t('saved.browse')}</AppLink>
            </Button>
            {together}
          </div>
        }
      />
    );
  }
  // Nhà vừa bỏ lưu có thể còn trên URL.
  const picked = onUrl.filter((id) => saved.data.some((home) => home.id === id));
  const ids = saved.data.map(({ id }) => id);
  const showCompare = canCompare && saved.data.length >= MIN_COMPARED;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PriceEmailToggle />
        <div className="flex flex-wrap gap-2">
          {together}
          {showCompare && ids.length <= MAX_COMPARED ? (
            <Button asChild variant="secondary">
              <AppLink href={serializeCompared(toPath(routes.compareHomes), { homes: ids })}>
                {t('compare.all', { count: ids.length })}
              </AppLink>
            </Button>
          ) : null}
        </div>
      </div>
      <ListingGrid>
        {saved.data.map((home) => (
          <ListingWithActions
            key={home.id}
            className={cn(picked.includes(home.id) && 'outline-3 outline-primary')}
            card={
              <ListingCard
                listing={home}
                className={INNER_CARD}
                onPhoto={
                  showCompare ? (
                    <CompareToggle home={home} picked={picked} onChange={setPicked} />
                  ) : null
                }
              />
            }
          >
            <div className="flex flex-col">
              <VisitLink home={home} />
              <HomeNote home={home} />
            </div>
          </ListingWithActions>
        ))}
      </ListingGrid>
      {showCompare ? (
        <CompareBar
          homes={saved.data.filter(({ id }) => picked.includes(id))}
          picked={picked}
          onClear={() => setPicked(null)}
        />
      ) : null}
    </div>
  );
}
