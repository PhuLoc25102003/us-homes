'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Avatar } from '@/components/common/person';
import { SettingsPanel, SettingsSection } from '@/components/common/settings-section';
import { Button } from '@/components/ui/button';
import { usePhoto, useSharePhoto } from '../hooks';

/** Ảnh Google của người mua: agent đã trả lời thì thấy, trừ khi tắt ở đây. Không có ảnh thì không hiện. */
export function PhotoSection({ name }: { name: string }) {
  const { t } = useTranslation();
  const photo = usePhoto().data;
  const share = useSharePhoto();
  if (!photo?.url) return null;
  const { url, isShared } = photo;
  const Icon = isShared ? EyeOff : Eye;
  return (
    <SettingsPanel>
      <SettingsSection
        id="your-photo"
        title={t('settings.photo')}
        hint={t('settings.photoHint')}
        action={
          <Button
            variant="secondary"
            loading={share.isPending}
            onClick={() =>
              share.mutate(!isShared, { onError: () => toast.error(t('settings.photoFailed')) })
            }
          >
            <Icon aria-hidden className="size-5" />
            {t(isShared ? 'settings.photoHide' : 'settings.photoShow')}
          </Button>
        }
      >
        <div className="flex items-center gap-3">
          <Avatar name={name} photoUrl={isShared ? url : null} className="size-14 text-body" />
          <p role="status" className="min-w-0 text-small">
            {t(isShared ? 'settings.photoShown' : 'settings.photoHidden')}
          </p>
        </div>
      </SettingsSection>
    </SettingsPanel>
  );
}
