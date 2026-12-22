'use client';

import { LISTING_STATUSES, type ManagedListing } from '@homes/shared';
import Image from 'next/image';
import { useQueryStates } from 'nuqs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { useManagedListings } from '../hooks';
import { managedParsers } from '../search-params';
import { ListingStatus } from './listing-status';
import { RemoveListing } from './remove-listing';

const ROW = 'flex flex-col gap-4 border-b border-border py-4 sm:flex-row sm:items-center';

export function ManagedListingsSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('search.loading')}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} aria-hidden className={ROW}>
          <Skeleton className="aspect-[3/2] w-full sm:w-36" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </LoadingState>
  );
}

function ManagedRow({ listing }: { listing: ManagedListing }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { addressLine, city, state, postalCode } = listing;
  return (
    <li className={ROW}>
      <div className="relative aspect-[3/2] w-full shrink-0 overflow-hidden rounded-md bg-surface-muted sm:w-36">
        {listing.coverPhotoUrl ? (
          <Image
            src={listing.coverPhotoUrl}
            alt=""
            fill
            sizes="(min-width: 640px) 144px, 100vw"
            className="object-cover"
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
            {t('listing.noPhoto')}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-h3 font-semibold">{formatUsd(listing.priceUsd)}</p>
          <ListingStatus status={listing.status} />
        </div>
        <AppLink
          href={toPath(routes.listing(listing))}
          className="inline-flex min-h-11 items-center underline"
        >
          {`${addressLine}, ${city}, ${state} ${postalCode}`}
        </AppLink>
        {listing.agentName ? (
          <p className="text-small text-text-muted">
            {t('manage.agent', { name: listing.agentName })}
          </p>
        ) : null}
      </div>
      {listing.canEdit ? (
        <div className="flex gap-2">
          <Button asChild variant="secondary">
            <AppLink
              href={toPath(routes.editHome(listing.id))}
              aria-label={t('manage.editHome', { address: addressLine })}
            >
              {t('manage.edit')}
            </AppLink>
          </Button>
          <RemoveListing listing={listing} />
        </div>
      ) : null}
    </li>
  );
}

/** Nhà của công ty, đủ 4 trạng thái. Trạng thái lọc nằm trên URL. */
export function ManagedListings() {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const [{ status }, setFilter] = useQueryStates(managedParsers);
  const query = useManagedListings(status);
  const homes = query.data?.pages.flatMap((page) => page.data) ?? [];
  const addHome = (
    <Button asChild>
      <AppLink href={toPath(routes.newHome)}>{t('manage.add')}</AppLink>
    </Button>
  );

  let body;
  if (query.isPending) {
    body = <ManagedListingsSkeleton />;
  } else if (query.isError) {
    body = <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  } else if (homes.length === 0) {
    body = status ? (
      <EmptyState
        title={t('manage.emptyStatusTitle')}
        action={
          <Button variant="secondary" onClick={() => void setFilter({ status: null })}>
            {t('manage.showAll')}
          </Button>
        }
      />
    ) : (
      <EmptyState title={t('manage.emptyTitle')} description={t('manage.emptyHint')} />
    );
  } else {
    body = (
      <>
        <ul
          aria-busy={query.isPlaceholderData}
          className={cn(
            'border-t border-border transition-opacity',
            query.isPlaceholderData && 'opacity-60',
          )}
        >
          {homes.map((home) => (
            <ManagedRow key={home.id} listing={home} />
          ))}
        </ul>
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
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <Field className="w-48">
          <FieldLabel htmlFor={id}>{t('manage.status')}</FieldLabel>
          <NativeSelect
            id={id}
            value={status ?? ''}
            onChange={(event) =>
              void setFilter({
                status: LISTING_STATUSES.find((value) => value === event.target.value) ?? null,
              })
            }
          >
            <option value="">{t('manage.allStatuses')}</option>
            {LISTING_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`listing.status.${value}`)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {addHome}
      </div>
      {body}
    </div>
  );
}
