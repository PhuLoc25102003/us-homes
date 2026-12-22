'use client';

import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDownloadMyData, useMe } from '../hooks';
import { signedOutError } from '../queries';
import { MfaSection } from './mfa-section';
import { PasskeySection } from './passkey-section';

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
    <>
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="text-small text-text-muted">{t('settings.name')}</dt>
          <dd className="break-words">{me.data.displayName}</dd>
        </div>
        <div>
          <dt className="text-small text-text-muted">{t('settings.email')}</dt>
          <dd className="break-all">{me.data.email}</dd>
        </div>
      </dl>
      <PasskeySection />
      <MfaSection />
      <section aria-labelledby="your-data" className="flex max-w-[65ch] flex-col gap-3">
        <h2 id="your-data" className="text-h2 font-semibold">
          {t('settings.dataTitle')}
        </h2>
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
      </section>
    </>
  );
}
