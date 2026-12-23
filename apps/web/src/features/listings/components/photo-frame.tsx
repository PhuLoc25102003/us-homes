'use client';

import { ImagePlus } from 'lucide-react';
import Image from 'next/image';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FRAME } from '@/components/common/message-list';
import { PhotoPicker } from '@/components/common/photo-picker';
import { previewUrl } from '@/lib/photo-file';
import { cn } from '@/lib/utils';

export const PHOTO_TILE =
  'relative block aspect-[3/2] w-full overflow-hidden rounded-md bg-surface-muted';

export function CoverBadge() {
  const { t } = useTranslation();
  return (
    <span className="absolute top-1.5 start-1.5 rounded-full bg-primary px-2 py-0.5 text-tiny font-semibold text-primary-fg">
      {t('photoEditor.cover')}
    </span>
  );
}

/** Ảnh còn trong máy, chưa có địa chỉ trên server. */
export function LocalPhoto({ file, className }: { file: File; className?: string }) {
  return (
    <Image
      src={previewUrl(file)}
      alt={file.name}
      fill
      unoptimized
      className={cn('object-cover', className)}
    />
  );
}

interface Props {
  /** Dòng dưới tiêu đề: số ảnh, hoặc lời mời thêm ảnh. */
  summary: string;
  /** Đang tải lên: báo còn mấy ảnh. */
  progress?: string;
  /** `null` thì không thêm được. */
  onAdd: ((files: File[]) => void) | null;
  /** Các ô ảnh, mỗi ô một `li`. */
  tiles: ReactNode[];
  /** Hiện giữa tiêu đề và lưới, như các ảnh lỗi. */
  children?: ReactNode;
}

/**
 * Khung chung của phần ảnh ở trang thêm và trang sửa nhà. Tiêu đề và nút thêm dính trên đầu khi
 * cuộn, nên thêm ảnh ở đâu cũng được mà trang không nhảy; thả file vào chỗ nào trong khung cũng được.
 */
export function PhotoFrame({ summary, progress, onAdd, tiles, children }: Props) {
  const { t } = useTranslation();
  const [isOver, setIsOver] = useState(false);
  const isEmpty = tiles.length === 0;
  return (
    <section
      id="photos"
      aria-labelledby="photos-title"
      onDragOver={(event) => {
        if (!onAdd) return;
        event.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={({ currentTarget, relatedTarget }) => {
        if (!currentTarget.contains(relatedTarget as Node | null)) setIsOver(false);
      }}
      onDrop={(event) => {
        if (!onAdd) return;
        event.preventDefault();
        setIsOver(false);
        onAdd([...event.dataTransfer.files]);
      }}
      className={cn(
        FRAME,
        '@container flex min-w-0 scroll-mt-24 flex-col gap-4 p-4 sm:p-6',
        isOver && 'outline-2 outline-offset-8 outline-primary outline-dashed',
      )}
    >
      <div className="sticky top-17 z-[1] -mt-3 bg-surface py-3 lg:top-19">
        <div className="flex min-h-11 items-center justify-between gap-4">
          <h2 id="photos-title" className="text-h3 font-semibold">
            {t('photoEditor.title')}
          </h2>
          {onAdd && !isEmpty ? (
            <PhotoPicker multiple variant="secondary" onPick={onAdd}>
              <ImagePlus aria-hidden className="size-5" />
              {t('photoEditor.add')}
            </PhotoPicker>
          ) : null}
        </div>
        <p role="status" className="mt-1 text-small text-text-muted">
          {progress ?? summary}
        </p>
      </div>
      {children}
      {isEmpty && onAdd ? (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border-strong p-5">
          <PhotoPicker multiple variant="secondary" onPick={onAdd}>
            <ImagePlus aria-hidden className="size-5" />
            {t('photoEditor.add')}
          </PhotoPicker>
          <p className="text-small text-text-muted">{t('photoEditor.rules')}</p>
        </div>
      ) : null}
      {isEmpty ? null : (
        <>
          <ol
            aria-label={t('photoEditor.title')}
            className="grid grid-cols-3 gap-2 @lg:grid-cols-4 @3xl:grid-cols-6"
          >
            {tiles}
          </ol>
          <p className="text-small text-text-muted">{t('photoEditor.rules')}</p>
        </>
      )}
    </section>
  );
}
