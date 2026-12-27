'use client';

import type { ListingCard as Card } from '@homes/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { usePrefetchListing } from '../hooks';
import { homePhoto } from '../photo-return';
import { CardPhotos, PhotoSteps, useCardPhotos } from './card-photos';
import { HomeSpecs } from './home-specs';
import { HomeTags } from './home-tags';
import { HomeTransition, useHomeLink } from './home-transition';
import { NextOpenHouse } from './open-houses';
import { SaveButton } from './save-button';

/**
 * Ảnh bo góc đứng thẳng trên nền, giá là một nhãn vắt trên mép ảnh như ô tìm ở trang chủ. Link thật
 * tới trang chi tiết (Google đi theo được); nạp sẵn dữ liệu khi rê chuột hoặc focus.
 */
export function ListingCard({
  listing,
  priority = false,
  monthlyUsd,
  note,
  onPhoto,
  canSave = true,
  photoClassName,
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
}: {
  listing: Card;
  priority?: boolean;
  /** Tiền trả mỗi tháng, khi khách đang tìm theo số này. */
  monthlyUsd?: number;
  /** Vì sao nhà này được gợi ý, đứng trên địa chỉ. */
  note?: ReactNode;
  /** Nhãn hoặc nút đặt trên ảnh, dưới các nhãn của nhà. */
  onPhoto?: ReactNode;
  /** Nút trái tim để lưu nhà. */
  canSave?: boolean;
  /** Đổi chiều cao của ảnh. */
  photoClassName?: string;
  sizes?: string;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const prefetch = usePrefetchListing();
  const photos = useCardPhotos(listing);
  const link = useHomeLink();
  const place = `${listing.city}, ${listing.state} ${listing.postalCode}`;
  const address = `${listing.addressLine}, ${place}`;
  const photoShape = cn('aspect-[4/3]', photoClassName);
  const photo = (
    <CardPhotos
      {...homePhoto(listing.id)}
      photos={photos}
      address={address}
      sizes={sizes}
      priority={priority}
      className={cn('rounded-xl', photoShape)}
    />
  );

  return (
    // `h-full`: các thẻ cùng hàng cao bằng nhau dù có dòng mở cửa xem nhà hay không.
    <article {...photos.wake} className="group/card relative flex h-full flex-col">
      <AppLink
        href={toPath(routes.listing(listing))}
        onMouseEnter={() => prefetch(listing.id)}
        onFocus={() => prefetch(listing.id)}
        onNavigate={link.onNavigate}
        className="flex flex-1 flex-col rounded-xl outline-offset-4"
      >
        <HomeTransition part="photo" id={listing.id} isOn={link.isOpened}>
          {photo}
        </HomeTransition>
        <HomeTransition part="price" id={listing.id} isOn={link.isOpened}>
          <p className="relative -mt-6 ms-3 self-start rounded-full bg-surface px-4 py-1.5 text-h2 font-bold tracking-tight shadow-md transition-colors group-hover/card:bg-highlight group-hover/card:text-highlight-fg">
            {formatUsd(listing.priceUsd)}
          </p>
        </HomeTransition>
        <div className="flex flex-col gap-2 px-1 pt-3 pb-2">
          {monthlyUsd === undefined ? null : (
            <p className="font-medium text-primary">
              {t('listing.monthly', { price: formatUsd(monthlyUsd) })}
            </p>
          )}
          {note}
          <p>
            <span className="block text-h3 font-semibold">{listing.addressLine}</span>
            <span className="text-text-muted">{place}</span>
          </p>
          <HomeSpecs home={listing} />
          <NextOpenHouse openHouse={listing.nextOpenHouse} />
        </div>
      </AppLink>
      {/* Phủ đúng lên ảnh, để nút không nằm trong link. */}
      <div className={cn('pointer-events-none absolute inset-x-0 top-0 p-3', photoShape)}>
        <div className="flex flex-col items-start gap-2 pe-12 *:pointer-events-auto">
          <div className="pointer-events-none! flex flex-wrap gap-1.5 empty:hidden">
            <HomeTags home={listing} />
          </div>
          {onPhoto}
        </div>
        {canSave ? (
          <SaveButton
            listing={listing}
            className="pointer-events-auto absolute end-3 top-3 border-transparent"
          />
        ) : null}
        <PhotoSteps
          photos={photos}
          address={listing.addressLine}
          className="pointer-events-auto absolute end-3 bottom-8"
        />
      </div>
    </article>
  );
}
