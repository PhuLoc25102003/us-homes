'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { FactList } from '@/components/common/fact-list';
import { LocalTime } from '@/components/common/local-time';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { useStaffMember } from '../hooks';

/** Thông tin một nhân viên, cho quản lý của họ. */
export function StaffMemberFacts({ id }: { id: string }) {
  const { t } = useTranslation();
  const query = useStaffMember(id);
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
    <FactList
      facts={[
        { label: t('users.email'), value: member.email },
        { label: t('users.role'), value: t(`staff.roles.${member.role}`) },
        {
          label: t('users.status'),
          value: t(member.isLocked ? 'users.locked' : 'users.open'),
        },
        {
          label: t('users.license'),
          value: member.licenseNumber ?? t('users.none'),
        },
        {
          label: t('users.publicProfile'),
          value: t(member.isPublished ? 'users.shown' : 'users.hidden'),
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
  );
}
