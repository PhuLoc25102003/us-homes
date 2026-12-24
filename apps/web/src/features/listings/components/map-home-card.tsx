'use client';

import type { ListingCard } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsd } from '@/lib/utils';
import { CardPhotos, PhotoSteps, useCardPhotos } from './card-photos';
import { HomeSpecs } from './home-specs';
import { HomeTags } from './home-tags';
import { NextOpenHouse } from './open-houses';
import { SaveButton } from './save-button';

/** Thẻ nhỏ mở ra từ một điểm trên bản đồ. Không dùng `ListingCard`: mỗi trang chỉ được nối một ảnh cho mỗi nhà. */
export function MapHomeCard({ home }: { home: ListingCard }) {
  const toPath = useLocalePath();
  const photos = useCardPhotos(home);
  const place = `${home.city}, ${home.state} ${home.postalCode}`;
  return (
    <article {...photos.wake} className="group/card relative w-72 font-sans text-body">
      <AppLink href={toPath(routes.listing(home))} className="block outline-offset-0">
        <CardPhotos
          photos={photos}
          address={`${home.addressLine}, ${place}`}
          sizes="18rem"
          className="aspect-[3/2]"
        />
        <div className="flex flex-col gap-1.5 p-4">
          <p className="text-h2 font-bold tracking-tight">{formatUsd(home.priceUsd)}</p>
          <p className="text-small">
            <span className="block text-body font-semibold">{home.addressLine}</span>
            <span className="text-text-muted">{place}</span>
          </p>
          <HomeSpecs home={home} />
          <NextOpenHouse openHouse={home.nextOpenHouse} />
        </div>
      </AppLink>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[3/2] p-2">
        <div className="flex flex-wrap gap-1.5 pe-12">
          <HomeTags home={home} />
        </div>
        <SaveButton
          listing={home}
          className="pointer-events-auto absolute end-2 top-2 border-transparent"
        />
        <PhotoSteps
          photos={photos}
          address={home.addressLine}
          className="pointer-events-auto absolute end-2 bottom-2"
        />
      </div>
    </article>
  );
}
