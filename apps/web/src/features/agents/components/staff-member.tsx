'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { FactList } from '@/components/common/fact-list';
import { LockAccount } from '@/components/common/lock-account';
import { LocalTime } from '@/components/common/local-time';
import { RoleBadge } from '@/components/common/person';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { useSetStaffLocked, useStaffMember } from '../hooks';
import { TimeOff, TimeOffPlan } from './time-off';

/** Thông tin một nhân viên. `canManage`: quản lý của họ, không phải ADMIN. */
export function StaffMemberFacts({ id, canManage }: { id: string; canManage: boolean }) {
  const { t } = useTranslation();
  const query = useStaffMember(id);
  const setLocked = useSetStaffLocked(id);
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
  const member = query.data;
  return (
    <div className="flex flex-col gap-6 xl:gap-4">
      {canManage && member.isLockedBySupport ? (
        <p className="text-text-muted">{t('staff.lockedBySupport')}</p>
      ) : null}
      {canManage && !member.isLockedBySupport ? (
        <div className="flex flex-wrap items-center gap-2 max-sm:*:flex-1 xl:*:flex-1">
          <TimeOff id={id} plan={member} />
          <LockAccount name={member.name} isLocked={member.isLocked} setLocked={setLocked} />
        </div>
      ) : null}
      {canManage ? <TimeOffPlan id={id} plan={member} /> : null}
      <FactList
        facts={[
          { label: t('users.email'), value: member.email },
          { label: t('users.role'), value: <RoleBadge role={member.role} /> },
          {
            label: t('users.status'),
            value: member.isLocked ? (
              <span className="text-danger">{t('users.locked')}</span>
            ) : (
              t('users.open')
            ),
          },
          {
            label: t('users.license'),
            value: member.licenseNumber ?? t('users.none'),
          },
          {
            label: t('users.publicProfile'),
            value: t(member.isPublished && !member.isLocked ? 'users.shown' : 'users.hidden'),
          },
          { label: t('users.mfa'), value: t(member.mfaEnabled ? 'users.on' : 'users.off') },
          { label: t('users.homes'), value: member.homeCount },
          {
            label: t('users.clients'),
            value: t('users.clientsNew', {
              count: member.newClientCount,
              total: member.clientCount,
            }),
          },
          { label: t('users.joined'), value: <LocalTime value={member.createdAt} dateOnly /> },
        ]}
      />
    </div>
  );
}
