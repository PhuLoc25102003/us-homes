'use client';

import type { ListingCard as Card } from '@homes/shared';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import { usePrefetchListing } from '../hooks';
import { HomePhotoTransition } from './home-photo-transition';
import { ListingStatus } from './listing-status';
import { NextOpenHouse } from './open-houses';
import { PriceCut } from './price-cut';
import { SaveButton } from './save-button';

/** Link thật tới trang chi tiết (Google đi theo được); nạp sẵn dữ liệu khi rê chuột hoặc focus. */
export function ListingCard({
  listing,
  priority = false,
  monthlyUsd,
  onPhoto,
  canSave = true,
  className,
}: {
  listing: Card;
  priority?: boolean;
  /** Tiền trả mỗi tháng, khi khách đang tìm theo số này. */
  monthlyUsd?: number;
  /** Nút đặt ở góc dưới của ảnh. */
  onPhoto?: ReactNode;
  /** Nút trái tim để lưu nhà. */
  canSave?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const prefetch = usePrefetchListing();
  const address = `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`;

  return (
    // `h-full`: các thẻ cùng hàng cao bằng nhau dù có dòng mở cửa xem nhà hay không.
    <article
      className={cn(
        'group/card relative flex h-full flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-md',
        className,
      )}
    >
      <AppLink
        href={toPath(routes.listing(listing))}
        onMouseEnter={() => prefetch(listing.id)}
        onFocus={() => prefetch(listing.id)}
        className="flex flex-1 flex-col"
      >
        <HomePhotoTransition id={listing.id}>
          <div className="relative aspect-[3/2] overflow-hidden bg-surface-muted">
            {listing.coverPhotoUrl ? (
              <Image
                src={listing.coverPhotoUrl}
                alt={t('listing.photoAlt', { address })}
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                priority={priority}
                className="object-cover transition-transform duration-500 group-hover/card:scale-[1.04]"
              />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
                {t('listing.noPhoto')}
              </span>
            )}
            <ListingStatus status={listing.status} className="absolute top-3 start-3" />
          </div>
        </HomePhotoTransition>
        <div className="flex flex-col gap-1 p-4">
          <div className="flex flex-wrap items-center gap-x-3">
            <p className="text-h3 font-semibold">{formatUsd(listing.priceUsd)}</p>
            <PriceCut amount={listing.priceCutUsd} />
          </div>
          {monthlyUsd === undefined ? null : (
            <p className="font-medium text-primary">
              {t('listing.monthly', { price: formatUsd(monthlyUsd) })}
            </p>
          )}
          <p className="text-small text-text-muted">
            {t('listing.beds', { count: listing.beds })} ·{' '}
            {t('listing.baths', { count: listing.baths })}
            {listing.sqft ? ` · ${t('listing.sqft', { value: formatNumber(listing.sqft) })}` : ''}
          </p>
          <p className="text-small">{address}</p>
          <NextOpenHouse openHouse={listing.nextOpenHouse} />
        </div>
      </AppLink>
      {canSave ? <SaveButton listing={listing} className="absolute top-2 end-2" /> : null}
      {onPhoto ? (
        <div className="pointer-events-none absolute inset-x-0 top-0 flex aspect-[3/2] items-end p-2 *:pointer-events-auto">
          {onPhoto}
        </div>
      ) : null}
    </article>
  );
}
