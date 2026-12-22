'use client';

import type { ListingCard as Card } from '@homes/shared';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import { usePrefetchListing } from '../hooks';
import { SaveButton } from './save-button';

const STATUS_STYLE = {
  active: 'bg-primary-soft text-primary',
  pending: 'bg-warning-soft text-warning',
  sold: 'bg-danger-soft text-danger',
  off_market: 'bg-surface-muted text-text-muted',
} as const;

/** Link thật tới trang chi tiết (Google đi theo được); nạp sẵn dữ liệu khi rê chuột hoặc focus. */
export function ListingCard({ listing, priority = false }: { listing: Card; priority?: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const prefetch = usePrefetchListing();
  const address = `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`;

  return (
    <article className="relative flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
      <AppLink
        href={toPath(routes.listing(listing))}
        onMouseEnter={() => prefetch(listing.id)}
        onFocus={() => prefetch(listing.id)}
        className="flex flex-col"
      >
        <div
          className="relative aspect-[3/2] bg-surface-muted"
          style={{ viewTransitionName: `listing-photo-${listing.id}` }}
        >
          {listing.coverPhotoUrl ? (
            <Image
              src={listing.coverPhotoUrl}
              alt={t('listing.photoAlt', { address })}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              priority={priority}
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
              {t('listing.noPhoto')}
            </span>
          )}
          <span
            className={cn(
              'absolute top-3 left-3 rounded-full px-2.5 py-1 text-tiny font-medium',
              STATUS_STYLE[listing.status],
            )}
          >
            {t(`listing.status.${listing.status}`)}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-4">
          <p className="text-h3 font-semibold">{formatUsd(listing.priceUsd)}</p>
          <p className="text-small text-text-muted">
            {t('listing.beds', { count: listing.beds })} ·{' '}
            {t('listing.baths', { count: listing.baths })}
            {listing.sqft ? ` · ${t('listing.sqft', { value: formatNumber(listing.sqft) })}` : ''}
          </p>
          <p className="text-small">{address}</p>
        </div>
      </AppLink>
      <SaveButton listing={listing} className="absolute top-2 right-2" />
    </article>
  );
}
