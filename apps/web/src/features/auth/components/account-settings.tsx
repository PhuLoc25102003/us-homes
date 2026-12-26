'use client';

import type { AuthUser } from '@homes/shared';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { PANEL } from '@/components/common/frame';
import { Initials, RoleBadge } from '@/components/common/person';
import { ProfileSplit } from '@/components/common/profile-split';
import { SettingsPanel, SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useDownloadMyData, useMe } from '../hooks';
import { isAgent, signedOutError } from '../queries';
import { AccountSafety } from './account-safety';
import { DevicesSection } from './devices-section';
import { MfaSection } from './mfa-section';
import { NameForm } from './name-form';
import { PasskeySection } from './passkey-section';
import { PasswordSection } from './password-section';
import { PhotoSection } from './photo-section';

/** Đang đăng nhập bằng tài khoản nào. */
function Identity({ user }: { user: AuthUser }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <div className={cn(PANEL, 'flex flex-col gap-4 xl:p-5')}>
      <div className="flex items-center gap-4">
        <Initials
          name={user.displayName}
          className="size-16 bg-primary-soft text-h2 text-primary"
        />
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="max-w-full text-h3 font-semibold break-words">{user.displayName}</p>
          <RoleBadge role={user.role} />
        </div>
      </div>
      <p className="text-small break-all text-text-muted">{user.email}</p>
      {/* Agent sửa tên ở hồ sơ công khai, để một thông tin chỉ sửa ở một chỗ. */}
      {isAgent(user) ? (
        <Button
          asChild
          variant="secondary"
          className="h-auto min-h-11 text-center whitespace-normal"
        >
          <AppLink href={toPath(routes.profile)}>{t('settings.editInProfile')}</AppLink>
        </Button>
      ) : null}
    </div>
  );
}

export function AccountSettings() {
  const { t } = useTranslation();
  const me = useMe();
  const download = useDownloadMyData();

  if (me.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-28" />
      </LoadingState>
    );
  }
  if (!me.data) {
    return <AccountError error={me.error ?? signedOutError} onRetry={() => void me.refetch()} />;
  }

  const onDownload = () =>
    download.mutate(undefined, {
      onSuccess: () => toast.success(t('settings.downloaded')),
      onError: () => toast.error(t('settings.downloadFailed')),
    });

  return (
    <ProfileSplit
      profile={
        <div className="flex flex-col gap-6 xl:gap-4">
          <Identity user={me.data} />
          <AccountSafety />
        </div>
      }
    >
      {isAgent(me.data) ? null : (
        <SettingsPanel>
          <SettingsSection id="your-details" title={t('settings.details')}>
            <NameForm user={me.data} />
          </SettingsSection>
        </SettingsPanel>
      )}
      {me.data.role === 'BUYER' ? <PhotoSection name={me.data.displayName} /> : null}
      <SettingsPanel>
        <PasswordSection email={me.data.email} />
        <MfaSection />
        <PasskeySection />
      </SettingsPanel>
      <SettingsPanel>
        <DevicesSection />
      </SettingsPanel>
      <SettingsPanel>
        <SettingsSection
          id="your-data"
          title={t('settings.dataTitle')}
          hint={`${t('settings.dataHint')} ${t('settings.dataExcluded')}`}
          action={
            <Button variant="secondary" loading={download.isPending} onClick={onDownload}>
              <Download aria-hidden className="size-5" />
              {t('settings.download')}
            </Button>
          }
        />
      </SettingsPanel>
    </ProfileSplit>
  );
}
