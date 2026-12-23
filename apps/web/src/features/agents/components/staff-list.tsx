'use client';

import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useStaff } from '../hooks';
import { ChangeStaffRole } from './change-staff-role';
import { RemoveStaff } from './remove-staff';
import { ResetStaffMfa } from './reset-staff-mfa';

/** `canManage`: quản lý công ty. ADMIN chỉ xem và gỡ xác thực hai lớp. */
export function StaffList({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <MessageList
      query={useStaff()}
      emptyTitle={t('staff.emptyTitle')}
      emptyHint={t('staff.emptyHint')}
      loadingLabel={t('staff.loading')}
      moreLabel={t('staff.loadMore')}
    >
      {({ id, name, email, role, mfaEnabled, isSelf }) => {
        const Shield = mfaEnabled ? ShieldCheck : ShieldAlert;
        return (
          <MessageItem key={id}>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_8rem_17rem]">
              <div className="min-w-0">
                <h2 className="text-h3 font-semibold break-words">
                  {isSelf ? (
                    t('staff.you', { name })
                  ) : (
                    <AppLink
                      href={toPath(routes.staffMember(id))}
                      className="relative underline underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5"
                    >
                      {name}
                    </AppLink>
                  )}
                </h2>
                <p className="break-words text-text-muted">{email}</p>
              </div>
              <p className="xl:pt-0.5">{t(`staff.roles.${role}`)}</p>
              <div className="flex flex-col items-start gap-2 sm:col-start-2 xl:col-start-3">
                <p className="flex items-center gap-2 text-small">
                  <Shield
                    aria-hidden
                    className={cn('size-5 shrink-0', mfaEnabled ? 'text-success' : 'text-warning')}
                  />
                  {t(mfaEnabled ? 'staff.mfaOn' : 'staff.mfaOff')}
                </p>
              </div>
            </div>
            {isSelf || !(canManage || mfaEnabled) ? null : (
              <div className="mt-2 flex flex-wrap gap-2">
                {canManage ? (
                  <>
                    <ChangeStaffRole id={id} name={name} role={role} />
                    <RemoveStaff id={id} name={name} />
                  </>
                ) : null}
                {mfaEnabled ? <ResetStaffMfa id={id} name={name} /> : null}
              </div>
            )}
          </MessageItem>
        );
      }}
    </MessageList>
  );
}
