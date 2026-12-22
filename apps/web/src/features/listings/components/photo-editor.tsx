'use client';

import { MAX_LISTING_PHOTOS, PHOTO_LIGHTS, type ManagedPhoto } from '@homes/shared';
import { ImagePlus, LoaderCircle, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { PhotoPicker } from '@/components/common/photo-picker';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { photoErrorKey } from '@/lib/photo-file';
import { cn } from '@/lib/utils';
import { usePhotos, usePhotoUploads, useUpdatePhotos } from '../hooks';
import { RemovePhoto } from './remove-photo';

/** Một lời báo cho mọi lần lưu ảnh, để không chồng nhiều lời báo lên nhau. */
const TOAST = { id: 'photos' };

function Uploads({ listingId, canUpload }: { listingId: string; canUpload: boolean }) {
  const { t } = useTranslation();
  const [isOver, setIsOver] = useState(false);
  const { uploads, upload, dismiss } = usePhotoUploads(listingId);
  const add = (files: File[]) => files.forEach((file) => upload(file));

  return (
    <div className="flex flex-col gap-3">
      {canUpload ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsOver(true);
          }}
          onDragLeave={() => setIsOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsOver(false);
            add([...event.dataTransfer.files]);
          }}
          className={cn(
            'flex flex-col items-start gap-3 rounded-lg border border-dashed border-border-strong p-5 transition-colors',
            isOver && 'border-primary bg-primary-soft',
          )}
        >
          <PhotoPicker multiple variant="secondary" onPick={add}>
            <ImagePlus aria-hidden className="size-5" />
            {t('photoEditor.add')}
          </PhotoPicker>
          <p className="text-small text-text-muted">{t('photoEditor.rules')}</p>
        </div>
      ) : null}
      <ul aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {uploads.map(({ id, file, error, isWaiting }) => (
          <li
            key={id}
            className={cn(
              'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-surface-muted px-4 py-2',
              error && 'bg-danger-soft text-danger',
            )}
          >
            {error ? (
              <TriangleAlert aria-hidden className="size-5 shrink-0" />
            ) : (
              <LoaderCircle
                aria-hidden
                className={cn('size-5 shrink-0', !isWaiting && 'motion-safe:animate-spin')}
              />
            )}
            <span className="min-w-0 flex-1 basis-48 break-words">
              <span className="font-medium">{file.name}</span>{' '}
              {error
                ? t(photoErrorKey(error))
                : t(isWaiting ? 'photoEditor.waiting' : 'photoEditor.uploading')}
            </span>
            {error ? (
              <span className="flex gap-1">
                <Button
                  variant="ghost"
                  aria-label={t('photoEditor.retryPhoto', { name: file.name })}
                  onClick={() => {
                    dismiss(id);
                    upload(file);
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
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface RowProps {
  listingId: string;
  photo: ManagedPhoto;
  index: number;
  count: number;
  onChange: (change: Partial<Pick<ManagedPhoto, 'alt' | 'light'>>) => void;
  onMove: (to: number) => void;
}

function PhotoRow({ listingId, photo, index, count, onChange, onMove }: RowProps) {
  const { t } = useTranslation();
  const id = useId();
  const number = index + 1;
  return (
    <li className="grid gap-4 border-b border-border py-5 @sm:grid-cols-[8rem_minmax(0,1fr)] @xl:grid-cols-[12rem_minmax(0,1fr)]">
      <div className="relative aspect-[3/2] self-start overflow-hidden rounded-md bg-surface-muted">
        <Image
          src={photo.url}
          alt={photo.alt || t('photoEditor.photo', { number })}
          fill
          sizes="(min-width: 640px) 192px, 100vw"
          className="object-cover"
        />
        {index === 0 ? (
          <span className="absolute top-2 left-2 rounded-full bg-primary px-2.5 py-1 text-tiny font-semibold text-primary-fg">
            {t('photoEditor.cover')}
          </span>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field className="col-span-2">
          <FieldLabel htmlFor={`${id}-alt`}>{t('photoEditor.alt')}</FieldLabel>
          <Input
            id={`${id}-alt`}
            maxLength={200}
            defaultValue={photo.alt}
            placeholder={t('photoEditor.altHint')}
            onBlur={({ target }) => {
              const alt = target.value.trim();
              if (alt !== photo.alt) onChange({ alt });
            }}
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
              ...PHOTO_LIGHTS.map((value) => ({ value, label: t(`photoEditor.lights.${value}`) })),
            ]}
          />
        </Field>
        <div className="col-span-2">
          <RemovePhoto listingId={listingId} photo={photo} number={number} />
        </div>
      </div>
    </li>
  );
}

/** Ảnh của một căn nhà. Mỗi thay đổi được lưu ngay, không chờ nút lưu của form. */
export function PhotoEditor({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const query = usePhotos(listingId);
  const update = useUpdatePhotos(listingId);

  let body;
  if (query.isPending) {
    body = (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </LoadingState>
    );
  } else if (!query.data) {
    body = <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  } else {
    const { photos, canUpload } = query.data;
    const save = (next: ManagedPhoto[]) =>
      update.mutate(next, {
        onSuccess: () => toast.success(t('photoEditor.saved'), TOAST),
        onError: () => toast.error(t('photoEditor.saveError'), TOAST),
      });
    body = (
      <>
        <p className="text-text-muted">
          {photos.length === 0
            ? t(canUpload ? 'photoEditor.empty' : 'photoEditor.unavailable')
            : t('photoEditor.count', { count: photos.length, max: MAX_LISTING_PHOTOS })}
        </p>
        <Uploads
          listingId={listingId}
          canUpload={canUpload && photos.length < MAX_LISTING_PHOTOS}
        />
        {photos.length > 0 ? (
          <ol className="border-t border-border">
            {photos.map((photo, index) => (
              <PhotoRow
                key={photo.id}
                listingId={listingId}
                photo={photo}
                index={index}
                count={photos.length}
                onChange={(change) => save(photos.with(index, { ...photo, ...change }))}
                onMove={(to) => save(photos.toSpliced(index, 1).toSpliced(to, 0, photo))}
              />
            ))}
          </ol>
        ) : null}
      </>
    );
  }

  return (
    <section
      id="photos"
      aria-labelledby="photos-title"
      className="@container flex min-w-0 scroll-mt-24 flex-col gap-4"
    >
      <h2 id="photos-title" className="text-h2">
        {t('photoEditor.title')}
      </h2>
      {body}
    </section>
  );
}
