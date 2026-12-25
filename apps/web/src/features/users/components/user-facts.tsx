'use client';

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { FactList } from '@/components/common/fact-list';
import { LockAccount } from '@/components/common/lock-account';
import { LocalTime } from '@/components/common/local-time';
import { RoleBadge } from '@/components/common/person';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { useSetUserLocked, useUser } from '../hooks';
import { ChangeAccess } from './change-access';

interface Props {
  id: string;
  /** Nút gỡ xác thực hai lớp, chỉ hiện với nhân viên đang bật. */
  resetMfa: ReactNode;
}

/** Thông tin một tài khoản và những việc ADMIN làm được với nó. */
export function UserFacts({ id, resetMfa }: Props) {
  const { t } = useTranslation();
  const query = useUser(id);
  const setLocked = useSetUserLocked(id);
  if (query.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="h-12" />
        <Skeleton className="h-48" />
      </LoadingState>
    );
  }
  if (!query.data) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const user = query.data;
  return (
    <div className="flex flex-col gap-6 xl:gap-4">
      {user.canEdit ? (
        <div className="flex flex-wrap gap-2 max-sm:*:flex-1 xl:*:flex-1">
          <ChangeAccess user={user} />
          <LockAccount name={user.name} isLocked={user.isLocked} setLocked={setLocked} />
          {user.mfaEnabled && user.role !== 'BUYER' ? resetMfa : null}
        </div>
      ) : (
        <p className="text-text-muted">{t('users.supportHint')}</p>
      )}
      <FactList
        facts={[
          { label: t('users.email'), value: user.email },
          {
            label: t('users.emailStatus'),
            value: t(user.emailVerified ? 'users.verified' : 'users.unverified'),
          },
          {
            label: t('users.status'),
            value: user.isLocked ? (
              <span className="text-danger">{t('users.locked')}</span>
            ) : (
              t('users.open')
            ),
          },
          { label: t('users.role'), value: <RoleBadge role={user.role} /> },
          { label: t('users.brokerage'), value: user.brokerageName ?? t('users.none') },
          {
            label: t('users.logins'),
            value:
              user.logins.map((login) => t(`users.login.${login}`)).join(', ') || t('users.none'),
          },
          { label: t('users.mfa'), value: t(user.mfaEnabled ? 'users.on' : 'users.off') },
          ...(user.role === 'BUYER' || user.role === 'ADMIN'
            ? []
            : [
                { label: t('users.homes'), value: user.homeCount },
                { label: t('users.clients'), value: user.clientCount },
              ]),
          { label: t('users.joined'), value: <LocalTime value={user.createdAt} dateOnly /> },
        ]}
      />
    </div>
  );
}
