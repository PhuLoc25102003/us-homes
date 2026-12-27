'use client';

import type { ListingPhoto } from '@homes/shared';
import { Images } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { usePhotoLayers } from '../photo-layers';
import { returnPhoto, watchBack } from '../photo-return';
import { PhotoSteps, useSwipe } from './card-photos';
import { HomeTransition } from './home-transition';
import { PhotoUnderlay } from './photo-underlay';
import { Stage } from './stage';

/** Chỉ tải khi khách mở xem ảnh. */
const PhotoViewer = dynamic(() => import('./photo-viewer'), { ssr: false });

/** Ảnh ngang phủ khung cao: màn dọc phải tải theo chiều cao, nếu không sẽ mờ. */
const SIZES = '(min-width: 1024px) 100vw, 37rem';
const FRAMES = 4;

interface Props {
  listingId: string;
  photos: ListingPhoto[];
  /** Địa chỉ đủ, để đọc tên ảnh. */
  address: string;
  /** Tiêu đề của trang, nằm trên ảnh đầu tiên. */
  children: ReactNode;
  /** Giá và các con số chính. */
  bar: ReactNode;
}

/** Khung ảnh nhỏ: từng nhóm bốn ảnh, chỉ đổi nhóm khi đã xem hết nhóm trước. */
function framesAround(index: number, count: number) {
  const size = Math.min(FRAMES, count);
  const start = Math.min(Math.floor(index / FRAMES) * FRAMES, count - size);
  return Array.from({ length: size }, (_, slot) => start + slot);
}

/**
 * Đầu trang nhà: ảnh đầu tiên như bìa tạp chí, địa chỉ nằm trên ảnh. Các ảnh khác treo trong khung nhỏ, bấm thì
 * ảnh rời khung nở ra phủ cả đầu trang, giống trang chủ. Sang ảnh khác thì chữ lui đi để thấy trọn ảnh. Bấm
 * ảnh lớn thì mở đúng ảnh đó trên cả màn hình.
 */
export function HomeStage({ listingId, photos, address, children, bar }: Props) {
  const { t } = useTranslation();
  const count = photos.length;
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const { stage, layers, load, show } = usePhotoLayers(
    0,
    (position) => photos[position]?.url ?? '',
    SIZES,
  );

  const goTo = (position: number, frame?: HTMLElement) => {
    if (position === index) return;
    setIndex(position);
    void show(position, frame);
  };
  const go = (step: 1 | -1) => goTo((index + step + count) % count);
  const swipe = useSwipe(go);

  useLayoutEffect(() => {
    const element = stage.current;
    const stop = watchBack();
    return () => {
      stop();
      // Lúc này ảnh vẫn còn trong trang nên đo được chỗ của nó.
      if (element) returnPhoto(listingId, element);
    };
  }, [listingId, stage]);

  const open = (button: HTMLButtonElement) => {
    opener.current = button;
    setOpened(index);
  };
  const altOf = (position: number) =>
    photos[position]?.alt ||
    (position === 0 ? address : t('photos.alt', { number: position + 1, address }));

  if (count === 0) return <Stage bar={bar}>{children}</Stage>;
  return (
    <Stage
      bar={bar}
      className="min-h-[32rem] lg:min-h-[clamp(34rem,min(52vw,100svh-8rem),46rem)]"
      isClear={index > 0}
      photo={
        <HomeTransition part="photo" id={listingId}>
          <div
            ref={stage}
            {...swipe}
            className="absolute inset-0 touch-pan-y overflow-hidden rounded-2xl bg-brand"
          >
            <PhotoUnderlay of="home" id={listingId} />
            {layers.map(({ key, item, from }, order) => (
              <div
                key={key}
                style={from}
                className={cn(
                  'absolute inset-0 overflow-hidden rounded-2xl',
                  key > 0 && (from ? 'photo-opens' : 'modal-fade'),
                )}
              >
                <Image
                  src={photos[item]!.url}
                  // Chỉ ảnh đang xem có mô tả: `returnPhoto` cũng dựa vào đó.
                  alt={order === layers.length - 1 ? altOf(item) : ''}
                  fill
                  sizes={SIZES}
                  priority={key === 0}
                  decoding={key === 0 ? undefined : 'sync'}
                  className="object-cover"
                />
              </div>
            ))}
            <button
              type="button"
              aria-label={t('photos.open', { number: index + 1, count })}
              onClick={(event) => open(event.currentTarget)}
              className="absolute inset-0 cursor-zoom-in rounded-2xl -outline-offset-6"
            />
          </div>
        </HomeTransition>
      }
    >
      {children}
      <div className="no-script:hidden mt-auto flex items-end justify-between gap-2 px-3 lg:-mx-2 lg:justify-start lg:gutter">
        {count > 1 ? <PhotoSteps photos={{ photos, index, go }} address={address} /> : null}
        {count > 1 ? (
          <ul
            aria-label={t('listing.photosOf', { address })}
            className="flex gap-2.5 max-sm:hidden lg:absolute lg:end-0 lg:bottom-24 lg:flex-col lg:gap-3 lg:gutter"
          >
            {framesAround(index, count).map((position) => (
              <li key={position} className="w-20 lg:w-24 xl:w-28">
                <button
                  type="button"
                  aria-label={t('photos.alt', { number: position + 1, address })}
                  aria-current={position === index}
                  onPointerEnter={() => void load(position)}
                  onFocus={() => void load(position)}
                  onClick={(event) => goTo(position, event.currentTarget)}
                  className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-lg shadow-md ring-2 ring-on-scrim transition-[scale,opacity] duration-200 not-aria-[current=true]:hover:scale-105 aria-[current=true]:cursor-default aria-[current=true]:opacity-60"
                >
                  <Image
                    src={photos[position]!.url}
                    alt=""
                    fill
                    fetchPriority="low"
                    sizes="8rem"
                    className="object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <Button
          variant="secondary"
          className="border-0 shadow-sm"
          onClick={(event) => open(event.currentTarget)}
        >
          <Images aria-hidden className="size-5" />
          {t('photos.seeAll', { count })}
        </Button>
      </div>
      {opened !== null ? (
        <PhotoViewer
          photos={photos}
          address={address}
          start={opened}
          onClose={() => setOpened(null)}
          onReturnFocus={() => opener.current?.focus()}
        />
      ) : null}
    </Stage>
  );
}
