'use client';

import type { ListingCard } from '@homes/shared';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsd } from '@/lib/utils';
import { HomeSpecs } from './home-specs';
import { PriceCut } from './price-cut';
import { SaveButton } from './save-button';

/** Thẻ nhỏ mở ra từ một điểm trên bản đồ. Không dùng `ListingCard`: mỗi trang chỉ được nối một ảnh cho mỗi nhà. */
export function MapHomeCard({ home }: { home: ListingCard }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const address = `${home.addressLine}, ${home.city}, ${home.state} ${home.postalCode}`;
  return (
    <article className="relative w-64 font-sans text-body">
      <AppLink href={toPath(routes.listing(home))} className="block outline-offset-0">
        <div className="relative aspect-[3/2] bg-surface-muted">
          {home.coverPhotoUrl ? (
            <Image
              src={home.coverPhotoUrl}
              alt={t('listing.photoAlt', { address })}
              fill
              sizes="16rem"
              className="object-cover"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-small text-text-muted">
              {t('listing.noPhoto')}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1 p-3">
          <p className="text-h3 font-bold tracking-tight">{formatUsd(home.priceUsd)}</p>
          <PriceCut amount={home.priceCutUsd} />
          <HomeSpecs home={home} />
          <p className="text-small text-text-muted">{address}</p>
        </div>
      </AppLink>
      <SaveButton listing={home} className="absolute end-2 top-2" />
    </article>
  );
}
