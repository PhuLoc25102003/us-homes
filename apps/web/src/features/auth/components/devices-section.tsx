'use client';

import type { Device } from '@homes/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LocalTime } from '@/components/common/local-time';
import { SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDevices, useEndDevices } from '../hooks';

/** Đăng nhập lâu ngày thì có vài chục máy: chỉ hiện vài máy, còn lại mở khi cần. */
const FEW = 3;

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
    <li className="flex items-center justify-between gap-3 border-b border-border py-3">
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
  const [showsAll, setShowsAll] = useState(false);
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
    // Máy đang dùng đứng đầu, rồi tới máy mới dùng gần nhất.
    const sorted = devices.data.toSorted((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
    const hiddenCount = sorted.length - FEW;
    return (
      <>
        {/* Mở hết thì danh sách tự cuộn, không đẩy các mục bên dưới đi xa. */}
        <ul className="flex max-h-96 flex-col overflow-y-auto border-t border-border">
          {(showsAll ? sorted : sorted.slice(0, FEW)).map((device) => (
            <DeviceRow key={device.id} device={device} />
          ))}
        </ul>
        <div className="flex gap-2 empty:hidden max-sm:flex-col">
          {hiddenCount > 0 ? (
            <Button
              variant="secondary"
              aria-expanded={showsAll}
              onClick={() => setShowsAll(!showsAll)}
            >
              {showsAll ? t('devices.showFewer') : t('devices.showAll', { total: sorted.length })}
            </Button>
          ) : null}
          {sorted.length > 2 ? (
            <Button
              variant="secondary"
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
        </div>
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
