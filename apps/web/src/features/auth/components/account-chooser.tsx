'use client';

import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { initials } from '@/lib/utils';
import type { RememberedAccount } from '../remembered-accounts';
import { OrDivider } from './auth-methods';

interface Props {
  accounts: RememberedAccount[];
  onPick: (account: RememberedAccount) => void;
  onForget: (email: string) => void;
  onOther: () => void;
  onCreate: () => void;
}

/** Tài khoản từng đăng nhập trên máy này: bấm vào là khỏi gõ lại email. */
export function AccountChooser({ accounts, onPick, onForget, onOther, onCreate }: Props) {
  const { t } = useTranslation();
  return (
    <>
      <ul className="flex flex-col gap-3">
        {accounts.map((account) => (
          <li key={account.email} className="relative">
            <button
              type="button"
              onClick={() => onPick(account)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-border-strong bg-surface py-4 pr-14 pl-4 text-left transition-colors hover:bg-surface-muted"
            >
              <span
                aria-hidden
                className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft font-medium text-text"
              >
                {initials(account.name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{account.name}</span>
                <span className="block truncate text-small text-text-muted">{account.email}</span>
              </span>
            </button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('login.forget', { email: account.email })}
              onClick={() => onForget(account.email)}
              className="absolute inset-y-0 right-2 my-auto"
            >
              <X aria-hidden className="size-4" />
            </Button>
          </li>
        ))}
      </ul>
      <OrDivider />
      <div className="flex flex-col gap-3">
        <Button variant="secondary" size="lg" onClick={onOther}>
          {t('login.otherAccount')}
        </Button>
        <Button variant="secondary" size="lg" onClick={onCreate}>
          {t('signup.submit')}
        </Button>
      </div>
    </>
  );
}
