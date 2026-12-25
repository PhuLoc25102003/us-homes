'use client';

import { Circle, CircleAlert, CircleCheck, MonitorSmartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PANEL } from '@/components/common/frame';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useDevices, useMfa, usePasskeys } from '../hooks';

const GOOD = <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />;
const WEAK = <CircleAlert aria-hidden className="size-5 shrink-0 text-warning" />;
const NEUTRAL = <Circle aria-hidden className="size-5 shrink-0 text-text-muted" />;

/** Nhìn một lần là biết tài khoản đang được bảo vệ tới đâu; bấm vào dòng nào thì tới phần đó. */
export function AccountSafety() {
  const { t } = useTranslation();
  const mfa = useMfa();
  const passkeys = usePasskeys();
  const devices = useDevices();
  if (mfa.isPending || passkeys.isPending || devices.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-56" />
      </LoadingState>
    );
  }
  // Tải lỗi thì từng phần bên cạnh đã báo và có nút thử lại.
  if (!mfa.data || !passkeys.data || !devices.data) return null;
  const { hasPassword, isEnabled } = mfa.data;
  const passkeyCount = passkeys.data.length;
  const rows = [
    {
      id: 'password',
      icon: hasPassword ? GOOD : NEUTRAL,
      label: t('password.title'),
      value: t(hasPassword ? 'settings.passwordSet' : 'users.none'),
    },
    {
      id: 'two-step-login',
      icon: isEnabled ? GOOD : WEAK,
      label: t('mfa.title'),
      value: t(isEnabled ? 'users.on' : 'users.off'),
    },
    {
      id: 'passkeys',
      icon: passkeyCount > 0 ? GOOD : NEUTRAL,
      label: t('passkeys.title'),
      value: passkeyCount || t('users.none'),
    },
    {
      id: 'devices',
      icon: <MonitorSmartphone aria-hidden className="size-5 shrink-0 text-text-muted" />,
      label: t('settings.devices'),
      value: devices.data.length,
    },
  ];
  return (
    <nav aria-labelledby="safety" className={cn(PANEL, 'xl:p-5')}>
      <h2 id="safety" className="font-semibold">
        {t('settings.safety')}
      </h2>
      {hasPassword && !isEnabled ? (
        <p className="mt-1 text-small text-text-muted">{t('settings.safetyTip')}</p>
      ) : null}
      <ul className="mt-2 -mb-2">
        {rows.map(({ id, icon, label, value }) => (
          <li key={id} className="border-b border-border last:border-b-0">
            <a
              href={`#${id}`}
              className="flex min-h-11 items-center gap-3 py-2 text-small underline-offset-4 hover:underline"
            >
              {icon}
              <span className="min-w-0 flex-1">{label}</span>
              <span className="font-medium tabular-nums">{value}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
