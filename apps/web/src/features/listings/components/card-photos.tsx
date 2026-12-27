'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState, type ComponentProps, type TouchEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/** Vuốt ngắn hơn mức này thì coi như chạm. */
const SWIPE_PX = 40;

interface HomePhotos {
  photoUrls?: string[];
  coverPhotoUrl: string | null;
}

/** Dữ liệu trong cache có thể có từ trước khi có `photoUrls`. */
function photosOf(home: HomePhotos): string[] {
  if (home.photoUrls?.length) return home.photoUrls;
  return home.coverPhotoUrl ? [home.coverPhotoUrl] : [];
}

/** Vuốt ngang để sang ảnh khác, đúng chiều đọc của trang. */
export function useSwipe(go: (step: 1 | -1) => void) {
  const touchX = useRef<number | null>(null);
  return {
    onTouchStart: ({ touches }: TouchEvent) => {
      touchX.current = touches[0]?.clientX ?? null;
    },
    onTouchEnd: ({ changedTouches, currentTarget }: TouchEvent) => {
      const moved = (changedTouches[0]?.clientX ?? 0) - (touchX.current ?? 0);
      if (touchX.current === null || Math.abs(moved) < SWIPE_PX) return;
      const isRtl = getComputedStyle(currentTarget).direction === 'rtl';
      go(moved < 0 === isRtl ? -1 : 1);
    },
  };
}

/** Ảnh đang xem của một thẻ. Đặt `wake` lên khung ngoài: chỉ tải ảnh kế tiếp khi khách để ý tới nhà đó. */
export function useCardPhotos(home: HomePhotos) {
  const photos = photosOf(home);
  const [index, setIndex] = useState(0);
  const [isAwake, setIsAwake] = useState(false);
  const count = photos.length;
  const wake = () => setIsAwake(true);
  const go = (step: 1 | -1) => {
    wake();
    if (count > 1) setIndex((index + step + count) % count);
  };
  const swipe = useSwipe(go);
  return {
    photos,
    index,
    /** Ảnh cần có sẵn trong trang. */
    loaded: isAwake && count > 1 ? [0, index, (index + 1) % count] : [0],
    go,
    wake: { onPointerEnter: wake, onFocus: wake },
    swipe: {
      ...swipe,
      onTouchStart: (event: TouchEvent) => {
        wake();
        swipe.onTouchStart(event);
      },
    },
  };
}

type Photos = ReturnType<typeof useCardPhotos>;

export function CardPhotos({
  photos: { photos, index, loaded, swipe },
  address,
  alt,
  sizes,
  priority = false,
  className,
  ...props
}: ComponentProps<'div'> & {
  photos: Photos;
  address: string;
  /** Mô tả của ảnh đang xem. Trống thì nói theo địa chỉ. */
  alt?: string;
  sizes: string;
  priority?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      {...props}
      {...swipe}
      className={cn('relative touch-pan-y overflow-hidden bg-surface-muted', className)}
    >
      {photos.length === 0 ? (
        <span className="absolute inset-0 grid place-items-center px-4 text-center text-small text-text-muted">
          {t('listing.noPhoto')}
        </span>
      ) : null}
      {photos.map((url, position) =>
        loaded.includes(position) ? (
          <Image
            key={url}
            src={url}
            alt={position === index ? alt || t('listing.photoAlt', { address }) : ''}
            fill
            sizes={sizes}
            priority={priority && position === 0}
            className={cn(
              'object-cover transition-[opacity,scale] duration-500 group-hover/card:scale-[1.03]',
              position !== index && 'opacity-0',
            )}
          />
        ) : null,
      )}
    </div>
  );
}

const STEP =
  'grid size-11 cursor-pointer place-items-center rounded-full transition-colors hover:bg-surface-muted';

/** Nút lướt ảnh. Đặt ngoài link của thẻ, và chỉ hiện khi nhà có hơn một ảnh. */
export function PhotoSteps({
  photos: { photos, index, go },
  address,
  className,
}: {
  photos: Pick<Photos, 'index' | 'go'> & { photos: { length: number } };
  address: string;
  className?: string;
}) {
  const { t } = useTranslation();
  if (photos.length < 2) return null;
  const position = { number: index + 1, count: photos.length };
  return (
    <div
      role="group"
      aria-label={t('listing.photosOf', { address })}
      className={cn('flex items-center rounded-full bg-surface text-text shadow-sm', className)}
    >
      <button
        type="button"
        aria-label={t('photos.previous')}
        onClick={() => go(-1)}
        className={STEP}
      >
        <ChevronLeft aria-hidden className="size-5" />
      </button>
      <span
        aria-live="polite"
        className="pointer-events-none relative z-1 -mx-1.5 text-tiny font-medium tabular-nums"
      >
        <span className="sr-only">{t('photos.position', position)}</span>
        <span aria-hidden dir="ltr">
          {`${position.number}/${position.count}`}
        </span>
      </span>
      <button type="button" aria-label={t('photos.next')} onClick={() => go(1)} className={STEP}>
        <ChevronRight aria-hidden className="size-5" />
      </button>
    </div>
  );
}
