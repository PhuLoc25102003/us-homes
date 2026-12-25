'use client';

import type { StaffInvite } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { FRAME, LIST_ROW } from '@/components/common/frame';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useCancelStaffInvite, useInviteStaff, useStaff, useStaffInvites } from '../hooks';
import { InviteStaff } from './invite-staff';

function InviteRow({ id, email, role, isExpired }: StaffInvite) {
  const { t } = useTranslation();
  const resend = useInviteStaff();
  const cancel = useCancelStaffInvite(id);
  return (
    <li
      className={cn(LIST_ROW, 'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3')}
    >
      <div className="min-w-0">
        <p className="font-medium break-all">{email}</p>
        <p className="text-small text-text-muted">
          {t(`staff.roles.${role}`)}
          {isExpired ? <span className="ms-3 text-warning">{t('staff.inviteExpired')}</span> : null}
        </p>
      </div>
      <div className="-ms-4 flex flex-wrap sm:ms-0">
        <Button
          variant="ghost"
          aria-label={t('staff.resendFor', { email })}
          loading={resend.isPending}
          onClick={() =>
            resend.mutate(
              { email, role },
              { onSuccess: () => toast.success(t('staff.inviteSent', { email })) },
            )
          }
        >
          {t('staff.resend')}
        </Button>
        <Button
          variant="ghost"
          aria-label={t('staff.cancelInviteFor', { email })}
          loading={cancel.isPending}
          onClick={() =>
            cancel.mutate(undefined, {
              onSuccess: () => toast.success(t('staff.inviteCancelled', { email })),
            })
          }
        >
          {t('staff.cancelInvite')}
        </Button>
      </div>
      <FieldError className="w-full">
        {resend.errorKey ? t(resend.errorKey) : cancel.isError ? t('staff.changeError') : null}
      </FieldError>
    </li>
  );
}

/** Nút mời và những lời mời chưa ai nhận. Chưa có lời mời nào thì chỉ có nút. */
export function StaffInvites() {
  const { t } = useTranslation();
  const invites = useStaffInvites();
  // Hết phiên hay chưa bật xác thực hai lớp: danh sách nhân viên bên dưới đã báo.
  if (!useStaff().isSuccess) return null;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className="font-display text-h1 font-light">{t('staff.title')}</h2>
        <InviteStaff />
      </div>
      {invites.isPending ? (
        <LoadingState label={t('staff.invitesLoading')}>
          <Skeleton className="h-16" />
        </LoadingState>
      ) : invites.isError ? (
        <div className="flex flex-wrap items-center gap-3">
          <FieldError>{t('staff.invitesError')}</FieldError>
          <Button variant="secondary" onClick={() => void invites.refetch()}>
            {t('states.retry')}
          </Button>
        </div>
      ) : invites.data.length > 0 ? (
        <section aria-labelledby="staff-invites">
          <h3 id="staff-invites" className="text-h3 font-semibold">
            {t('staff.invites')}
          </h3>
          <ul className={cn(FRAME, 'mt-3')}>
            {invites.data.map((invite) => (
              <InviteRow key={invite.id} {...invite} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
