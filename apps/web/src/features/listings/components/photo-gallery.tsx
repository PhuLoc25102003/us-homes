'use client';

import type { ListingPhoto } from '@homes/shared';
import { Images } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { HomePhotoTransition } from './home-photo-transition';

/** Chỉ tải khi khách mở xem ảnh. */
const PhotoViewer = dynamic(() => import('./photo-viewer'), { ssr: false });

interface Props {
  listingId: string;
  photos: ListingPhoto[];
  address: string;
}

/** Ảnh đầu trang nhà. Bấm vào ảnh nào thì mở đúng ảnh đó trên cả màn hình. */
export function PhotoGallery({ listingId, photos, address }: Props) {
  const { t } = useTranslation();
  const [opened, setOpened] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [cover, ...rest] = photos;
  if (!cover) return null;

  const open = (index: number, button: HTMLButtonElement) => {
    opener.current = button;
    setOpened(index);
  };

  const photo = ({ url, alt }: ListingPhoto, index: number) => {
    const image = (
      <Image
        src={url}
        alt={alt || (index === 0 ? address : t('photos.alt', { number: index + 1, address }))}
        fill
        priority={index === 0}
        sizes={index === 0 ? '(min-width: 640px) 66vw, 100vw' : '33vw'}
        className="object-cover"
      />
    );
    if (photos.length === 1) return image;
    return (
      <button
        type="button"
        aria-label={t('photos.open', { number: index + 1, count: photos.length })}
        onClick={(event) => open(index, event.currentTarget)}
        className="absolute inset-0 cursor-zoom-in rounded-xl outline-offset-[-4px]"
      >
        {image}
      </button>
    );
  };

  return (
    <div className="relative grid gap-2 sm:grid-cols-3">
      <HomePhotoTransition id={listingId}>
        <div className="relative aspect-[3/2] overflow-hidden rounded-xl sm:col-span-2 sm:row-span-2">
          {photo(cover, 0)}
        </div>
      </HomePhotoTransition>
      {rest.slice(0, 2).map((item, index) => (
        <div
          key={item.url}
          className="relative hidden aspect-[3/2] overflow-hidden rounded-xl sm:block"
        >
          {photo(item, index + 1)}
        </div>
      ))}
      {photos.length > 1 ? (
        <Button
          variant="secondary"
          onClick={(event) => open(0, event.currentTarget)}
          className="absolute end-3 top-3 shadow-md sm:top-auto sm:bottom-3"
        >
          <Images aria-hidden className="size-5" />
          {t('photos.seeAll', { count: photos.length })}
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
