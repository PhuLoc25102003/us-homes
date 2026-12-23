'use client';

import { MAX_LISTING_PHOTOS, type ManagedPhoto } from '@homes/shared';
import { LoaderCircle, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { photoErrorKey } from '@/lib/photo-file';
import { cn } from '@/lib/utils';
import { usePhotos, usePhotoUploads, useUpdatePhotos, useUploadPhotos } from '../hooks';
import { PhotoDetails } from './photo-details';
import { CoverBadge, LocalPhoto, PHOTO_TILE, PhotoFrame } from './photo-frame';

/** Một lời báo cho mọi lần lưu ảnh, để không chồng nhiều lời báo lên nhau. */
const TOAST = { id: 'photos' };

/** Ảnh không tải lên được. Đứng trên lưới để thấy ngay, bấm thử lại hoặc bỏ. */
function FailedUploads({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const { uploads, dismiss } = usePhotoUploads(listingId);
  const upload = useUploadPhotos();
  return (
    <ul aria-live="polite" className="flex flex-col gap-2 empty:hidden">
      {uploads.map(({ id, file, error }) =>
        error ? (
          <li
            key={id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-danger-soft px-4 py-2 text-danger"
          >
            <TriangleAlert aria-hidden className="size-5 shrink-0" />
            <span className="min-w-0 flex-1 basis-48 break-words">
              <span className="font-medium">{file.name}</span> {t(photoErrorKey(error))}
            </span>
            <span className="flex gap-1">
              <Button
                variant="ghost"
                aria-label={t('photoEditor.retryPhoto', { name: file.name })}
                onClick={() => {
                  dismiss(id);
                  upload(listingId, [file]);
                }}
              >
                {t('photoEditor.retry')}
              </Button>
              <Button
                variant="ghost"
                aria-label={t('photoEditor.dismissPhoto', { name: file.name })}
                onClick={() => dismiss(id)}
              >
                {t('photoEditor.dismiss')}
              </Button>
            </span>
          </li>
        ) : null,
      )}
    </ul>
  );
}

function Photos({ listingId, photos, canUpload }: PhotosProps) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const tiles = useRef(new Map<string, HTMLButtonElement>());
  const update = useUpdatePhotos(listingId);
  const upload = useUploadPhotos();
  const running = usePhotoUploads(listingId).uploads.filter(({ error }) => !error);
  const room = MAX_LISTING_PHOTOS - photos.length - running.length;

  const save = (next: ManagedPhoto[]) =>
    update.mutate(next, {
      onSuccess: () => toast.success(t('photoEditor.saved'), TOAST),
      onError: () => toast.error(t('photoEditor.saveError'), TOAST),
    });
  const onAdd = (files: File[]) => {
    if (files.length > room) toast.error(t('photoEditor.tooMany', { count: room }), TOAST);
    upload(listingId, files.slice(0, room));
  };
  const openIndex = photos.findIndex(({ id }) => id === openId);
  const open = photos[openIndex];

  return (
    <>
      <PhotoFrame
        summary={
          photos.length === 0
            ? t(canUpload ? 'photoEditor.empty' : 'photoEditor.unavailable')
            : t('photoEditor.count', { count: photos.length, max: MAX_LISTING_PHOTOS })
        }
        progress={running.length > 0 ? t('photoEditor.left', { count: running.length }) : undefined}
        onAdd={canUpload && room > 0 ? onAdd : null}
        tiles={[
          ...photos.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button"
                ref={(element) => {
                  if (element) tiles.current.set(photo.id, element);
                  else tiles.current.delete(photo.id);
                }}
                onClick={() => setOpenId(photo.id)}
                className={cn(PHOTO_TILE, 'cursor-pointer transition-opacity hover:opacity-85')}
              >
                <Image
                  src={photo.url}
                  alt={photo.alt}
                  fill
                  sizes="(min-width: 640px) 160px, 33vw"
                  className="object-cover"
                />
                <span className="sr-only">{t('photoEditor.editPhoto', { number: index + 1 })}</span>
                {index === 0 ? <CoverBadge /> : null}
              </button>
            </li>
          )),
          ...running.map(({ id, file, isWaiting }) => (
            <li key={id} className={PHOTO_TILE}>
              <LocalPhoto file={file} className="opacity-40" />
              <span className="absolute inset-0 grid place-items-center">
                <LoaderCircle
                  aria-hidden
                  className={cn('size-6', isWaiting ? 'opacity-40' : 'motion-safe:animate-spin')}
                />
              </span>
              <span className="sr-only">
                {t(isWaiting ? 'photoEditor.waiting' : 'photoEditor.uploading')}
              </span>
            </li>
          )),
        ]}
      >
        <FailedUploads listingId={listingId} />
      </PhotoFrame>
      {open ? (
        <PhotoDetails
          listingId={listingId}
          photo={open}
          index={openIndex}
          count={photos.length}
          onChange={(change) => save(photos.with(openIndex, { ...open, ...change }))}
          onMove={(to) => save(photos.toSpliced(openIndex, 1).toSpliced(to, 0, open))}
          onShow={(index) => setOpenId(photos[index]?.id ?? null)}
          onClose={() => setOpenId(null)}
          onReturnFocus={() => tiles.current.get(open.id)?.focus()}
        />
      ) : null}
    </>
  );
}

interface PhotosProps {
  listingId: string;
  photos: ManagedPhoto[];
  canUpload: boolean;
}

/** Ảnh của một căn nhà. Mỗi thay đổi được lưu ngay, không chờ nút lưu của form. */
export function PhotoEditor({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const query = usePhotos(listingId);
  if (query.data) return <Photos listingId={listingId} {...query.data} />;
  if (query.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </LoadingState>
    );
  }
  return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
}
