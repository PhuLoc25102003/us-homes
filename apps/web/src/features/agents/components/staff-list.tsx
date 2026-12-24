'use client';

import { Lock, Palmtree, ShieldAlert, ShieldCheck } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { ChipFilter } from '@/components/common/link-filter';
import { ListToolbar } from '@/components/common/list-toolbar';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Initials, RoleBadge } from '@/components/common/person';
import { formatDay } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useStaff } from '../hooks';
import { ChangeStaffRole } from './change-staff-role';
import { RemoveStaff } from './remove-staff';
import { ResetStaffMfa } from './reset-staff-mfa';

const STAFF_ROLES = ['AGENT', 'BROKER_ADMIN', 'ADMIN'] as const;

/** `canManage`: quản lý công ty. ADMIN chỉ xem và gỡ xác thực hai lớp. */
export function StaffList({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const locale = useLocale();
  const [text, setText] = useState('');
  const [role, setRole] = useQueryState('role', parseAsStringLiteral(STAFF_ROLES));
  const query = useStaff({ text, role: role ?? undefined });
  const isFiltered = Boolean(text || role);
  const list = (
    <MessageList
      query={query}
      emptyTitle={t(isFiltered ? 'users.emptyTitle' : 'staff.emptyTitle')}
      emptyHint={t(isFiltered ? 'staff.noMatchHint' : 'staff.emptyHint')}
      loadingLabel={t('staff.loading')}
      moreLabel={t('staff.loadMore')}
    >
      {({ id, name, email, role, mfaEnabled, isLocked, awayFrom, awayUntil, isSelf }) => {
        const Shield = mfaEnabled ? ShieldCheck : ShieldAlert;
        return (
          <MessageItem key={id}>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 xl:grid-cols-[auto_minmax(0,1fr)_8rem_17rem]">
              <Initials name={name} />
              <div className="min-w-0">
                <h2 className="text-h3 font-semibold break-words">
                  {isSelf ? (
                    t('staff.you', { name })
                  ) : (
                    <AppLink
                      href={toPath(routes.staffMember(id))}
                      className="relative underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5 hover:underline"
                    >
                      {name}
                    </AppLink>
                  )}
                </h2>
                <p className="text-small break-words text-text-muted">{email}</p>
              </div>
              <div className="col-start-2 xl:col-start-3">
                <RoleBadge role={role} />
              </div>
              <div className="col-start-2 flex flex-col items-start gap-2 xl:col-start-4">
                <p className="flex items-center gap-2 text-small">
                  <Shield
                    aria-hidden
                    className={cn('size-5 shrink-0', mfaEnabled ? 'text-success' : 'text-warning')}
                  />
                  {t(mfaEnabled ? 'staff.mfaOn' : 'staff.mfaOff')}
                </p>
                {isLocked ? (
                  <p className="flex items-center gap-2 text-small">
                    <Lock aria-hidden className="size-5 shrink-0 text-warning" />
                    {t('users.locked')}
                  </p>
                ) : null}
                {awayUntil ? (
                  <p className="flex items-center gap-2 text-small">
                    <Palmtree aria-hidden className="size-5 shrink-0 text-text-muted" />
                    {awayFrom
                      ? t('away.between', {
                          from: formatDay(awayFrom, locale),
                          to: formatDay(awayUntil, locale),
                        })
                      : t('away.until', { day: formatDay(awayUntil, locale) })}
                  </p>
                ) : null}
              </div>
            </div>
            {isSelf || !(canManage || mfaEnabled) ? null : (
              <div className="mt-2 flex flex-wrap gap-2 sm:ps-14">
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
  if (query.isError) return list;
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar search={{ label: t('staff.search'), value: text, onCommit: setText }} />
      <ChipFilter
        label={t('users.filter')}
        value={role}
        onChange={(value) => void setRole(value)}
        options={[
          { value: null, label: t('users.all') },
          // Quản lý công ty không thấy tài khoản hỗ trợ của trang web.
          ...STAFF_ROLES.filter((value) => value !== 'ADMIN' || !canManage).map((value) => ({
            value,
            label: t(`staff.roles.${value}`),
          })),
        ]}
      />
      <div
        aria-busy={query.isPlaceholderData}
        className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
      >
        {list}
      </div>
    </div>
  );
}
