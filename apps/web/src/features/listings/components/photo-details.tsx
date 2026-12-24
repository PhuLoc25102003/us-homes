'use client';

import { PHOTO_LIGHTS, type ManagedPhoto } from '@homes/shared';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Image from 'next/image';
import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { RemovePhoto } from './remove-photo';

interface Props {
  listingId: string;
  photo: ManagedPhoto;
  index: number;
  count: number;
  onChange: (change: Partial<Pick<ManagedPhoto, 'alt' | 'light'>>) => void;
  onMove: (to: number) => void;
  /** Mở ảnh khác, để sửa liền nhiều ảnh mà không phải đóng hộp thoại. */
  onShow: (index: number) => void;
  onClose: () => void;
  /** Trả focus về ảnh vừa xem trong lưới, kể cả khi đã bấm sang ảnh khác. */
  onReturnFocus: () => void;
}

/** Hộp thoại của một ảnh. Mỗi thay đổi được lưu ngay. */
export function PhotoDetails({
  listingId,
  photo,
  index,
  count,
  onChange,
  onMove,
  onShow,
  onClose,
  onReturnFocus,
}: Props) {
  const { t } = useTranslation();
  const id = useId();
  const alt = useRef<HTMLInputElement>(null);
  const number = index + 1;
  const saveAlt = () => {
    const typed = alt.current?.value.trim() ?? photo.alt;
    if (typed !== photo.alt) onChange({ alt: typed });
  };

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (isOpen) return;
        // Đóng bằng Esc thì ô nhập không kịp báo rời focus.
        saveAlt();
        onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onReturnFocus();
        }}
        className="max-w-4xl px-5 py-5 sm:px-6 sm:py-6"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <DialogTitle className="text-h3 font-semibold">
            {t('photoEditor.numberOf', { number, count })}
          </DialogTitle>
          <div className="flex">
            <Button
              variant="ghost"
              size="icon"
              disabled={index === 0}
              aria-label={t('photoEditor.previous')}
              onClick={() => onShow(index - 1)}
            >
              <ChevronLeft aria-hidden className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={number === count}
              aria-label={t('photoEditor.next')}
              onClick={() => onShow(index + 1)}
            >
              <ChevronRight aria-hidden className="size-5" />
            </Button>
            <DialogClose asChild>
              <Button variant="ghost" size="icon" aria-label={t('photoEditor.close')}>
                <X aria-hidden className="size-5" />
              </Button>
            </DialogClose>
          </div>
        </div>
        <div className="grid gap-x-6 gap-y-4 md:grid-cols-[3fr_2fr]">
          <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-surface-muted">
            <Image
              src={photo.url}
              alt={photo.alt || t('photoEditor.photo', { number })}
              fill
              sizes="(min-width: 768px) 500px, 100vw"
              className="object-contain"
            />
          </div>
          <div className="grid grid-cols-2 content-start gap-3">
            <Field className="col-span-2">
              <FieldLabel htmlFor={`${id}-alt`}>{t('photoEditor.alt')}</FieldLabel>
              <Input
                key={photo.id}
                ref={alt}
                id={`${id}-alt`}
                maxLength={200}
                defaultValue={photo.alt}
                placeholder={t('photoEditor.altHint')}
                onBlur={saveAlt}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-position`}>{t('photoEditor.position')}</FieldLabel>
              <Select
                id={`${id}-position`}
                value={String(number)}
                onValueChange={(value) => onMove(Number(value) - 1)}
                options={Array.from({ length: count }, (_, at) => ({
                  value: String(at + 1),
                  label: at === 0 ? t('photoEditor.first') : String(at + 1),
                }))}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${id}-light`}>{t('photoEditor.light')}</FieldLabel>
              <Select
                id={`${id}-light`}
                value={photo.light ?? ''}
                onValueChange={(value) =>
                  onChange({ light: PHOTO_LIGHTS.find((light) => light === value) ?? null })
                }
                options={[
                  { value: '', label: t('photoEditor.lights.none') },
                  ...PHOTO_LIGHTS.map((value) => ({
                    value,
                    label: t(`photoEditor.lights.${value}`),
                  })),
                ]}
              />
            </Field>
            <div className="col-span-2">
              <RemovePhoto listingId={listingId} photo={photo} number={number} />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
