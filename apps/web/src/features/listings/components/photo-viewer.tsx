'use client';

import type { ListingPhoto } from '@homes/shared';
import { X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogTitle, FullScreenDialogContent } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { PhotoSteps } from './card-photos';

interface Props {
  photos: ListingPhoto[];
  address: string;
  /** Ảnh mở đầu tiên. */
  start: number;
  onClose: () => void;
  /** Trả focus về nút đã bấm. */
  onReturnFocus: () => void;
}

/**
 * Xem mọi ảnh trên cả màn hình, cùng nền và cùng nút với đầu trang nhà. Màn dọc: ảnh ở trên, mọi ảnh thành lưới
 * bên dưới nên không có khoảng trống. Màn ngang: ảnh lớn, các khung nhỏ thành cột ở cuối hàng. Vuốt nhờ
 * `scroll-snap` của trình duyệt.
 */
export default function PhotoViewer({ photos, address, start, onClose, onReturnFocus }: Props) {
  const { t, i18n } = useTranslation();
  // Ngôn ngữ viết từ phải sang trái: ảnh sau nằm bên trái, vị trí cuộn là số âm.
  const side = i18n.dir() === 'rtl' ? -1 : 1;
  const strip = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(start);

  const frames = useRef<HTMLUListElement>(null);
  const count = photos.length;

  const goTo = (index: number) => {
    const element = strip.current;
    // Nhảy xa thì không lướt qua các ảnh ở giữa.
    element?.scrollTo({
      left: side * index * element.clientWidth,
      behavior: Math.abs(index - current) > 1 ? 'instant' : 'auto',
    });
  };
  const go = (step: 1 | -1) => goTo((current + step + count) % count);

  // Khung nhỏ của ảnh đang xem luôn nằm trong tầm mắt.
  useEffect(() => {
    frames.current?.children[current]?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  return (
    <Dialog open onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}>
      <FullScreenDialogContent
        onOpenAutoFocus={() =>
          strip.current?.scrollTo({
            left: side * start * strip.current.clientWidth,
            behavior: 'instant',
          })
        }
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          go((event.key === 'ArrowRight') === (side === 1) ? 1 : -1);
        }}
      >
        <div className="flex items-center justify-between gap-3 py-2 ps-4 pe-2 landscape:ps-5">
          <DialogTitle className="line-clamp-2 min-w-0 font-display text-h3 leading-tight max-sm:text-body">
            {address}
          </DialogTitle>
          <div className="flex shrink-0 items-center gap-2">
            <PhotoSteps
              photos={{ photos, index: current, go }}
              address={address}
              className="border border-border shadow-none"
            />
            <DialogClose asChild>
              <Button variant="ghost" size="icon" aria-label={t('photos.close')}>
                <X aria-hidden className="size-5" />
              </Button>
            </DialogClose>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 gap-3 pb-2 portrait:flex-col landscape:pe-2">
          <div
            ref={strip}
            // Vùng cuộn được phải nhận focus để cuộn bằng bàn phím.
            tabIndex={0}
            role="group"
            aria-label={t('photos.all')}
            onScroll={({ currentTarget }) =>
              setCurrent(Math.round(Math.abs(currentTarget.scrollLeft) / currentTarget.clientWidth))
            }
            className={cn(
              'flex min-w-0 snap-x snap-mandatory overflow-x-auto overflow-y-hidden -outline-offset-3 [scrollbar-width:none] motion-safe:scroll-smooth landscape:flex-1',
              count > 1 ? 'portrait:aspect-[4/3] portrait:shrink-0' : 'flex-1',
            )}
          >
            {photos.map((photo, index) => (
              <div
                key={photo.url}
                className="grid h-full w-full shrink-0 snap-center snap-always place-items-center px-2 [container-type:size]"
              >
                {/* Chỉ tải ảnh đang xem và ảnh kề bên. Khung ôm sát ảnh thật nên góc bo luôn nằm trên ảnh. */}
                {Math.abs(index - current) <= 1 ? (
                  <Image
                    src={photo.url}
                    alt={photo.alt || t('photos.alt', { number: index + 1, address })}
                    width={1800}
                    height={1200}
                    sizes="100vw"
                    loading="eager"
                    onLoad={({ currentTarget: image }) =>
                      image.style.setProperty(
                        '--ratio',
                        String(image.naturalWidth / image.naturalHeight),
                      )
                    }
                    // Lớn nhất có thể mà vẫn trọn trong khung, theo đúng tỉ lệ của ảnh.
                    className="h-auto w-[min(100cqw,100cqh*var(--ratio,1.5))] max-w-none rounded-2xl"
                  />
                ) : null}
              </div>
            ))}
          </div>
          {count > 1 ? (
            <ul
              ref={frames}
              aria-label={t('listing.photosOf', { address })}
              className="gap-2 overflow-y-auto p-2 portrait:grid portrait:min-h-0 portrait:flex-1 portrait:grid-cols-2 portrait:content-start sm:portrait:grid-cols-3 landscape:flex landscape:w-24 landscape:shrink-0 landscape:flex-col lg:landscape:w-36"
            >
              {photos.map((photo, index) => (
                <li key={photo.url} className="shrink-0">
                  <button
                    type="button"
                    aria-label={t('photos.alt', { number: index + 1, address })}
                    aria-current={index === current}
                    onClick={() => goTo(index)}
                    className="relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-lg ring-primary ring-offset-2 ring-offset-bg transition-opacity duration-200 not-aria-[current=true]:opacity-70 hover:opacity-100 focus-visible:opacity-100 aria-[current=true]:ring-2"
                  >
                    <Image
                      src={photo.url}
                      alt=""
                      fill
                      sizes="(min-width: 40rem) 17rem, 50vw"
                      className="object-cover"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </FullScreenDialogContent>
    </Dialog>
  );
}
