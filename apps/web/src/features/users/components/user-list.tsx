'use client';

import type { Role } from '@homes/shared';
import { Lock } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { DebouncedInput } from '@/components/common/debounced-input';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Field, FieldLabel } from '@/components/ui/field';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useUsers } from '../hooks';

/** Mọi tài khoản. Từ khoá không nằm trên URL vì thường là email của một người. */
export function UserList({ role }: { role?: Role }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const [text, setText] = useState('');
  const query = useUsers({ text, role });
  return (
    <div className="flex flex-col gap-8">
      <Field className="sm:max-w-sm">
        <FieldLabel htmlFor={id}>{t('users.search')}</FieldLabel>
        <DebouncedInput id={id} value={text} onCommit={setText} />
      </Field>
      <div
        aria-busy={query.isPlaceholderData}
        className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
      >
        <MessageList
          query={query}
          emptyTitle={t('users.emptyTitle')}
          emptyHint={t('users.emptyHint')}
          loadingLabel={t('users.loading')}
          moreLabel={t('users.loadMore')}
        >
          {(user) => (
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
          )}
        </MessageList>
      </div>
    </div>
  );
}
