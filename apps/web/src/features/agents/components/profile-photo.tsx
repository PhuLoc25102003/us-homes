'use client';

import type { AgentProfile } from '@homes/shared';
import { UserRound } from 'lucide-react';
import Image from 'next/image';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { PhotoPicker } from '@/components/common/photo-picker';
import { SettingsSection } from '@/components/common/settings-section';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { photoErrorKey } from '@/lib/photo-file';
import { useSaveAgentPhoto } from '../hooks';

/** Ảnh hồ sơ, lưu ngay khi chọn. */
export function ProfilePhoto({ profile }: { profile: AgentProfile }) {
  const { t } = useTranslation();
  const save = useSaveAgentPhoto();
  const { photoUrl, canUploadPhoto, name } = profile;
  if (!photoUrl && !canUploadPhoto) return null;
  const isRemoving = save.isPending && save.variables === null;
  return (
    <SettingsSection id="profile-photo" title={t('profile.photoTitle')}>
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative grid size-28 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-muted text-text-muted">
          {photoUrl ? (
            <Image
              src={photoUrl}
              alt={t('profile.photo.alt', { name })}
              fill
              sizes="112px"
              className="object-cover"
            />
          ) : (
            <UserRound aria-hidden className="size-10" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {canUploadPhoto ? (
              <PhotoPicker
                variant="secondary"
                loading={save.isPending && !isRemoving}
                onPick={([file]) => {
                  if (!file) return;
                  save.mutate(file, { onSuccess: () => toast.success(t('profile.photo.saved')) });
                }}
              >
                {t(photoUrl ? 'profile.photo.replace' : 'profile.photo.add')}
              </PhotoPicker>
            ) : null}
            {photoUrl ? (
              <Button
                variant="ghost"
                loading={isRemoving}
                onClick={() =>
                  save.mutate(null, { onSuccess: () => toast.success(t('profile.photo.removed')) })
                }
              >
                {t('profile.photo.remove')}
              </Button>
            ) : null}
          </div>
          <p className="text-small text-text-muted">{t('profile.photo.hint')}</p>
          <FieldError>{save.isError ? t(photoErrorKey(save.error)) : null}</FieldError>
        </div>
      </div>
    </SettingsSection>
  );
}
