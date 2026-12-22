'use client';

import { useTranslation } from 'react-i18next';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { useStaff } from '../hooks';
import { ResetStaffMfa } from './reset-staff-mfa';

export function StaffList() {
  const { t } = useTranslation();
  return (
    <MessageList
      query={useStaff()}
      emptyTitle={t('staff.emptyTitle')}
      emptyHint={t('staff.emptyHint')}
      loadingLabel={t('staff.loading')}
      moreLabel={t('staff.loadMore')}
    >
      {({ id, name, email, role, mfaEnabled, isSelf }) => (
        <MessageItem key={id}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-h3 font-semibold break-words">
                {isSelf ? t('staff.you', { name }) : name}
              </h2>
              <p className="break-words text-text-muted">{email}</p>
              <p className="text-small text-text-muted">
                {t(`staff.roles.${role}`)} · {t(mfaEnabled ? 'staff.mfaOn' : 'staff.mfaOff')}
              </p>
            </div>
            {mfaEnabled && !isSelf ? <ResetStaffMfa id={id} name={name} /> : null}
          </div>
        </MessageItem>
      )}
    </MessageList>
  );
}
