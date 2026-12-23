'use client';

import { LISTING_STATUSES, type ManagedListing } from '@homes/shared';
import { Plus } from 'lucide-react';
import Image from 'next/image';
import { useQueryStates } from 'nuqs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { EmptyState, LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { useManagedListings } from '../hooks';
import { managedParsers } from '../search-params';
import { ListingStatus } from './listing-status';
import { RemoveListing } from './remove-listing';

const ROW =
  'grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 border-b border-border py-4 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-6';

export function ManagedListingsSkeleton() {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('search.loading')}>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} aria-hidden className={ROW}>
          <Skeleton className="aspect-[3/2] w-full" />
          <div className="flex flex-col gap-2">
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
      <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-surface-muted">
        {listing.coverPhotoUrl ? (
          <Image src={listing.coverPhotoUrl} alt="" fill sizes="144px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
            {t('listing.noPhoto')}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-1">
        {/* `before` nới vùng bấm cho đủ 44 px mà không đẩy các dòng ra xa. */}
        <AppLink
          href={toPath(routes.listing(listing))}
          className="relative text-h3 font-semibold break-words underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline"
        >
          {addressLine}
        </AppLink>
        <p className="text-small text-text-muted">{`${city}, ${state} ${postalCode}`}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-medium">{formatUsd(listing.priceUsd)}</p>
          <ListingStatus status={listing.status} />
        </div>
        <p className="text-small text-text-muted">
          {[
            t('manage.leads', { count: listing.leadCount }),
            t('manage.saves', { count: listing.savedCount }),
            listing.agentName
              ? t('manage.agent', { name: listing.agentName })
              : t('manage.noAgent'),
          ].join(' · ')}
        </p>
      </div>
      {listing.canEdit ? (
        <div className="col-start-2 flex gap-2 sm:col-start-3">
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
      {/* Không mở được trang thì cũng không có gì để lọc hay thêm. */}
      {query.isError ? null : (
        <div className="flex items-end justify-between gap-3">
          <Field className="min-w-0 flex-1 sm:max-w-48">
            <FieldLabel htmlFor={id}>{t('manage.status')}</FieldLabel>
            <Select
              id={id}
              shape="pill"
              value={status ?? ''}
              onValueChange={(value) => void setFilter({ status: value || null })}
              options={[
                { value: '', label: t('manage.allStatuses') },
                ...LISTING_STATUSES.map((value) => ({
                  value,
                  label: t(`listing.status.${value}`),
                })),
              ]}
            />
          </Field>
          <Button asChild>
            <AppLink href={toPath(routes.newHome)}>
              <Plus aria-hidden className="size-5 max-sm:hidden" />
              {t('manage.add')}
            </AppLink>
          </Button>
        </div>
      )}
      {body}
    </div>
  );
}

/** Nhà do một người đứng tên, ở trang chi tiết của họ. */
export function AgentHomes({ agentId }: { agentId: string }) {
  const { t } = useTranslation();
  const query = useManagedListings(null, agentId);
  if (query.isPending) return <ManagedListingsSkeleton />;
  if (!query.data) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const homes = query.data.pages.flatMap((page) => page.data);
  if (homes.length === 0) return <p className="text-text-muted">{t('users.noHomes')}</p>;
  return (
    <div className="flex flex-col gap-6">
      <ul className="border-t border-border">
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
    </div>
  );
}
