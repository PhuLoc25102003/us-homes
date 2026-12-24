'use client';

import { MAX_LISTING_PHOTOS, type ManagedListingDetail } from '@homes/shared';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { assertPhotoFile, photoErrorKey, releasePreview } from '@/lib/photo-file';
import { useCanUploadPhotos, useUploadPhotos } from '../hooks';
import { type AgentChoice, ListingForm } from './listing-form';
import { CoverBadge, LocalPhoto, PHOTO_TILE, PhotoFrame } from './photo-frame';

/** Thêm nhà. Ảnh chọn trước nằm trong máy, lưu nhà xong mới tải lên vì lúc đó nhà mới có `id`. */
export function NewListing({
  agentChoice,
  copyOf,
  viewerId,
}: {
  agentChoice: AgentChoice | null;
  copyOf: ManagedListingDetail | null;
  viewerId: string;
}) {
  const { t } = useTranslation();
  const [files, setFiles] = useState<File[]>([]);
  const [formKey, setFormKey] = useState(0);
  const canUpload = useCanUploadPhotos().data ?? false;
  const upload = useUploadPhotos();
  const room = MAX_LISTING_PHOTOS - files.length;

  const onAdd = (picked: File[]) => {
    const good = picked.filter((file) => {
      try {
        assertPhotoFile(file);
        return true;
      } catch (error) {
        toast.error(`${file.name}: ${t(photoErrorKey(error))}`);
        return false;
      }
    });
    if (good.length > room) toast.error(t('photoEditor.tooMany', { count: room }));
    setFiles([...files, ...good.slice(0, room)]);
  };

  return (
    // Màn hẹp thì ảnh đứng trước form, để không nằm dưới nút lưu.
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
      {canUpload ? (
        <div className="min-w-0 xl:col-start-2">
          <PhotoFrame
            summary={
              files.length === 0
                ? t('photoEditor.newEmpty')
                : t('photoEditor.picked', { count: files.length, max: MAX_LISTING_PHOTOS })
            }
            onAdd={room > 0 ? onAdd : null}
            tiles={files.map((file, index) => (
              // Cùng một file có thể được chọn hai lần.
              <li key={`${file.name}-${index}`} className={PHOTO_TILE}>
                <LocalPhoto file={file} />
                {index === 0 ? <CoverBadge /> : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t('photoEditor.unpick', { name: file.name })}
                  onClick={() => {
                    const rest = files.toSpliced(index, 1);
                    if (!rest.includes(file)) releasePreview(file);
                    setFiles(rest);
                  }}
                  className="absolute top-0 end-0 hover:bg-transparent"
                >
                  <span className="rounded-full bg-scrim p-1 text-on-scrim">
                    <X aria-hidden className="size-4" />
                  </span>
                </Button>
              </li>
            ))}
          />
        </div>
      ) : null}
      <div className="min-w-0 xl:col-start-1 xl:row-start-1">
        <ListingForm
          key={formKey}
          agentChoice={agentChoice}
          copyOf={copyOf}
          // Chép từ nhà khác thì không đụng tới bản nháp đang có.
          draft={
            copyOf ? undefined : { userId: viewerId, onStartOver: () => setFormKey(formKey + 1) }
          }
          onCreated={(id) => upload(id, files)}
        />
      </div>
    </div>
  );
}
