'use client';

import type { ListingPhoto } from '@homes/shared';
import { Images } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { CardPhotos, useCardPhotos } from './card-photos';
import { HomePhotoTransition } from './home-photo-transition';
import { PhotoArrow } from './photo-arrow';

/** Chỉ tải khi khách mở xem ảnh. */
const PhotoViewer = dynamic(() => import('./photo-viewer'), { ssr: false });

interface Props {
  listingId: string;
  photos: ListingPhoto[];
  address: string;
}

/** Ảnh đầu trang nhà. Mũi tên hai bên hay vuốt để chuyển, hai ảnh nhỏ là hai ảnh kế tiếp. Bấm vào ảnh nào thì mở đúng ảnh đó trên cả màn hình. */
export function PhotoGallery({ listingId, photos, address }: Props) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const slides = useCardPhotos({ photoUrls: photos.map(({ url }) => url), coverPhotoUrl: null });
  const { index, go, wake } = slides;
  const count = photos.length;
  const cover = photos[index];
  if (!cover) return null;

  const open = (position: number, button: HTMLButtonElement) => {
    opener.current = button;
    setOpened(position);
  };
  const altOf = (position: number) =>
    photos[position]?.alt ||
    (position === 0 ? address : t('photos.alt', { number: position + 1, address }));

  const big = (
    <CardPhotos
      photos={slides}
      address={address}
      alt={altOf(index)}
      sizes="(min-width: 640px) 66vw, 100vw"
      priority
      className="size-full"
    />
  );
  const opens = (position: number, image: ReactNode) => (
    <button
      type="button"
      aria-label={t('photos.open', { number: position + 1, count })}
      onClick={(event) => open(position, event.currentTarget)}
      className="absolute inset-0 cursor-zoom-in rounded-xl outline-offset-[-4px]"
    >
      {image}
    </button>
  );
  const next = [index + 1, index + 2].slice(0, count - 1).map((position) => position % count);

  return (
    <div {...wake} className="relative grid gap-2 sm:grid-cols-3">
      <HomePhotoTransition id={listingId}>
        <div className="relative aspect-[3/2] overflow-hidden rounded-xl sm:col-span-2 sm:row-span-2">
          {count > 1 ? (
            <>
              {opens(index, big)}
              <PhotoArrow to="previous" onClick={() => go(-1)} />
              <PhotoArrow to="next" onClick={() => go(1)} />
              <p aria-live="polite" className="sr-only">
                {t('photos.position', { number: index + 1, count })}
              </p>
            </>
          ) : (
            big
          )}
        </div>
      </HomePhotoTransition>
      {next.map((position, slot) => (
        <div
          key={slot}
          className="relative hidden aspect-[3/2] overflow-hidden rounded-xl sm:block"
        >
          {opens(
            position,
            <Image
              src={photos[position]!.url}
              alt={altOf(position)}
              fill
              sizes="33vw"
              className="object-cover"
            />,
          )}
        </div>
      ))}
      {count > 1 ? (
        <Button
          variant="secondary"
          onClick={(event) => open(index, event.currentTarget)}
          className="absolute end-3 top-3 shadow-md sm:top-auto sm:bottom-3"
        >
          <Images aria-hidden className="size-5" />
          {t('photos.seeAll', { count })}
        </Button>
      ) : null}
      {opened !== null ? (
        <PhotoViewer
          photos={photos}
          address={address}
          start={opened}
          onClose={() => setOpened(null)}
          onReturnFocus={() => opener.current?.focus()}
        />
      ) : null}
    </div>
  );
}
