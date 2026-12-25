'use client';

import type { ListingPhoto } from '@homes/shared';
import { X } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogTitle, FullScreenDialogContent } from '@/components/ui/dialog';
import { PhotoArrow } from './photo-arrow';

interface Props {
  photos: ListingPhoto[];
  address: string;
  /** Ảnh mở đầu tiên. */
  start: number;
  onClose: () => void;
  /** Trả focus về nút đã bấm. */
  onReturnFocus: () => void;
}

/** Xem mọi ảnh trên cả màn hình. Vuốt nhờ `scroll-snap` của trình duyệt, không cần thư viện. */
export default function PhotoViewer({ photos, address, start, onClose, onReturnFocus }: Props) {
  const { t, i18n } = useTranslation();
  // Ngôn ngữ viết từ phải sang trái: ảnh sau nằm bên trái, vị trí cuộn là số âm.
  const side = i18n.dir() === 'rtl' ? -1 : 1;
  const strip = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(start);

  const goTo = (index: number) => {
    const element = strip.current;
    if (!element || index < 0 || index >= photos.length) return;
    element.scrollTo({ left: side * index * element.clientWidth });
  };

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
          const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!step) return;
          event.preventDefault();
          goTo(current + side * step);
        }}
      >
        <div className="flex items-center justify-between gap-4 px-4 py-2">
          <DialogTitle className="truncate text-small">{address}</DialogTitle>
          <DialogClose asChild>
            <Button variant="onBrand" size="icon" aria-label={t('photos.close')}>
              <X aria-hidden className="size-5" />
            </Button>
          </DialogClose>
        </div>
        <div className="relative flex min-h-0 flex-1">
          <div
            ref={strip}
            // Vùng cuộn được phải nhận focus để cuộn bằng bàn phím.
            tabIndex={0}
            role="group"
            aria-label={t('photos.all')}
            onScroll={({ currentTarget }) =>
              setCurrent(Math.round(Math.abs(currentTarget.scrollLeft) / currentTarget.clientWidth))
            }
            className="flex min-w-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none] motion-safe:scroll-smooth"
          >
            {photos.map((photo, index) => (
              <div
                key={photo.url}
                className="relative h-full w-full shrink-0 snap-center snap-always"
              >
                {/* Chỉ tải ảnh đang xem và ảnh kề bên. */}
                {Math.abs(index - current) <= 1 ? (
                  <Image
                    src={photo.url}
                    alt={photo.alt || t('photos.alt', { number: index + 1, address })}
                    fill
                    sizes="100vw"
                    loading="eager"
                    className="object-contain"
                  />
                ) : null}
              </div>
            ))}
          </div>
          <PhotoArrow to="previous" isEnd={current === 0} onClick={() => goTo(current - 1)} />
          <PhotoArrow
            to="next"
            isEnd={current === photos.length - 1}
            onClick={() => goTo(current + 1)}
          />
        </div>
        <p aria-live="polite" className="p-4 text-center text-small">
          {t('photos.position', { number: current + 1, count: photos.length })}
        </p>
      </FullScreenDialogContent>
    </Dialog>
  );
}
