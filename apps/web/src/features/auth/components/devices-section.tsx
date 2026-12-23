'use client';

import type { Device } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LocalTime } from '@/components/common/local-time';
import { SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDevices, useEndDevices } from '../hooks';

function useDeviceName() {
  const { t } = useTranslation();
  return ({ browser, os }: Device) => {
    if (browser && os) return t('devices.name', { browser, os });
    return browser ?? os ?? t('devices.unknown');
  };
}

function DeviceRow({ device }: { device: Device }) {
  const { t } = useTranslation();
  const name = useDeviceName()(device);
  const end = useEndDevices(device.id);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
      <div className="min-w-0">
        <p className="font-medium break-words">{name}</p>
        <p className="text-small text-text-muted">
          {device.isCurrent ? (
            t('devices.current')
          ) : (
            <>
              {t('devices.lastUsed')} <LocalTime value={device.lastUsedAt} dateOnly />
            </>
          )}
        </p>
      </div>
      {device.isCurrent ? null : (
        <Button
          variant="secondary"
          aria-label={t('devices.endNamed', { name })}
          loading={end.isPending}
          onClick={() =>
            end.mutate(undefined, {
              onSuccess: () => toast.success(t('devices.ended', { name })),
              onError: () => toast.error(t('devices.endFailed')),
            })
          }
        >
          {t('nav.logout')}
        </Button>
      )}
    </li>
  );
}

/** Nơi đang đăng nhập, và đăng xuất từ xa. */
export function DevicesSection() {
  const { t } = useTranslation();
  const devices = useDevices();
  const endOthers = useEndDevices();

  const content = () => {
    if (devices.isPending) {
      return (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-14" />
        </LoadingState>
      );
    }
    if (!devices.data) {
      return <AccountError error={devices.error} onRetry={() => void devices.refetch()} />;
    }
    return (
      <>
        <ul className="flex flex-col border-t border-border">
          {devices.data.map((device) => (
            <DeviceRow key={device.id} device={device} />
          ))}
        </ul>
        {devices.data.length > 2 ? (
          <Button
            variant="secondary"
            className="self-start"
            loading={endOthers.isPending}
            onClick={() =>
              endOthers.mutate(undefined, {
                onSuccess: () => toast.success(t('devices.othersEnded')),
                onError: () => toast.error(t('devices.endFailed')),
              })
            }
          >
            {t('devices.endOthers')}
          </Button>
        ) : null}
      </>
    );
  };

  return (
    <SettingsSection id="devices" title={t('devices.title')}>
      <p>{t('devices.intro')}</p>
      {content()}
    </SettingsSection>
  );
}
