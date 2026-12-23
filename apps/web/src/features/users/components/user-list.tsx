'use client';

import { roleSchema } from '@homes/shared';
import { Lock } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { ChipFilter } from '@/components/common/link-filter';
import { ListToolbar } from '@/components/common/list-toolbar';
import { MessageItem, MessageListSkeleton } from '@/components/common/message-list';
import { Pagination } from '@/components/common/pagination';
import { EmptyState } from '@/components/common/state-views';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useBrokerages, useUsers } from '../hooks';
import { toUserFilter, userParsers } from '../search-params';

/** Mọi tài khoản. Từ khoá không nằm trên URL vì thường là email của một người. */
export function UserList() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [text, setText] = useState('');
  const [state, setState] = useQueryStates(userParsers);
  const query = useUsers(toUserFilter(state, text));
  const companies = useBrokerages().data ?? [];
  // Đổi điều kiện thì về trang đầu.
  const filter = (next: Partial<typeof state>) => void setState({ ...next, page: null });
  const { role, company, access } = state;
  if (query.isPending) return <MessageListSkeleton label={t('users.loading')} />;
  if (query.isError) {
    return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { data: users, meta } = query.data;
  return (
    <div className="flex flex-col gap-4">
      <ListToolbar
        search={{
          label: t('users.search'),
          value: text,
          onCommit: (value) => {
            setText(value);
            // Ghi lại URL khi không cần sẽ huỷ lượt mở trang đang chạy, nếu vừa gõ vừa bấm tên.
            if (state.page !== 1) filter({});
          },
        }}
        filters={[
          {
            label: t('users.brokerage'),
            value: company ?? '',
            onChange: (value) => filter({ company: value || null }),
            options: [
              { value: '', label: t('users.anyBrokerage') },
              ...companies.map(({ id, name }) => ({ value: id, label: name })),
            ],
          },
          {
            label: t('users.status'),
            value: access ?? '',
            onChange: (value) =>
              filter({ access: value === 'open' || value === 'locked' ? value : null }),
            options: [
              { value: '', label: t('users.anyStatus') },
              { value: 'open', label: t('users.open') },
              { value: 'locked', label: t('users.locked') },
            ],
          },
        ]}
      />
      <ChipFilter
        label={t('users.filter')}
        value={role}
        onChange={(value) => filter({ role: value })}
        options={[
          { value: null, label: t('users.all') },
          ...roleSchema.options.map((value) => ({ value, label: t(`staff.roles.${value}`) })),
        ]}
      />
      {users.length === 0 ? (
        <EmptyState title={t('users.emptyTitle')} description={t('users.emptyHint')} />
      ) : (
        <>
          <ul
            aria-busy={query.isPlaceholderData}
            className={cn(
              'flex flex-col border-t border-border pt-5 transition-opacity',
              query.isPlaceholderData && 'opacity-60',
            )}
          >
            {users.map((user) => (
              <MessageItem key={user.id}>
                <div className="grid gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <h2 className="text-h3 font-semibold break-words">
                      <AppLink
                        href={toPath(routes.user(user.id))}
                        className="relative underline underline-offset-4 before:absolute before:inset-x-0 before:-inset-y-2.5"
                      >
                        {user.name}
                      </AppLink>
                    </h2>
                    <p className="break-words text-text-muted">{user.email}</p>
                  </div>
                  <div className="min-w-0">
                    <p>{t(`staff.roles.${user.role}`)}</p>
                    {user.brokerageName ? (
                      <p className="break-words text-text-muted">{user.brokerageName}</p>
                    ) : null}
                    {user.isLocked ? (
                      <p className="flex items-center gap-2 text-danger">
                        <Lock aria-hidden className="size-4 shrink-0" />
                        {t('users.locked')}
                      </p>
                    ) : null}
                  </div>
                </div>
              </MessageItem>
            ))}
          </ul>
          <Pagination
            meta={meta}
            onPage={(page) => void setState({ page }, { history: 'push', scroll: true })}
          />
        </>
      )}
    </div>
  );
}
