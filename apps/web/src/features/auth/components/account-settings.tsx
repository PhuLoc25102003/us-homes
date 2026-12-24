'use client';

import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useDownloadMyData, useMe } from '../hooks';
import { isAgent, signedOutError } from '../queries';
import { DevicesSection } from './devices-section';
import { MfaSection } from './mfa-section';
import { NameForm } from './name-form';
import { PasskeySection } from './passkey-section';
import { PasswordSection } from './password-section';

export function AccountSettings() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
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

  const hasProfile = isAgent(me.data);
  const onDownload = () =>
    download.mutate(undefined, {
      onSuccess: () => toast.success(t('settings.downloaded')),
      onError: () => toast.error(t('settings.downloadFailed')),
    });

  return (
    <>
      <SettingsSection id="your-details" title={t('settings.details')}>
        {/* Agent sửa tên ở hồ sơ công khai, để một thông tin chỉ sửa ở một chỗ. */}
        {hasProfile ? null : <NameForm user={me.data} />}
        <dl className="flex flex-col gap-3">
          {hasProfile ? (
            <div>
              <dt className="text-small text-text-muted">{t('settings.name')}</dt>
              <dd className="break-words">{me.data.displayName}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-small text-text-muted">{t('settings.email')}</dt>
            <dd className="break-all">{me.data.email}</dd>
          </div>
        </dl>
        {hasProfile ? (
          <Button asChild variant="secondary" className="self-start">
            <AppLink href={toPath(routes.profile)}>{t('settings.editInProfile')}</AppLink>
          </Button>
        ) : null}
      </SettingsSection>
      <PasswordSection email={me.data.email} />
      <PasskeySection />
      <MfaSection />
      <DevicesSection />
      <SettingsSection id="your-data" title={t('settings.dataTitle')}>
        <p>{t('settings.dataHint')}</p>
        <p className="text-small text-text-muted">{t('settings.dataExcluded')}</p>
        <Button
          variant="secondary"
          className="self-start"
          loading={download.isPending}
          onClick={onDownload}
        >
          <Download aria-hidden className="size-5" />
          {t('settings.download')}
        </Button>
      </SettingsSection>
    </>
  );
}
