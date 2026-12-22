'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { LocalTime } from '@/components/common/local-time';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAddPasskey, useMfa, usePasskeys } from '../hooks';
import { usePasskeySupport } from '../use-passkey-support';
import { MfaPasswordForm } from './mfa-password-form';
import { RemovePasskey } from './remove-passkey';

/** Xem, thêm và xoá passkey. */
export function PasskeySection() {
  const { t } = useTranslation();
  const passkeys = usePasskeys();
  const mfa = useMfa();
  const add = useAddPasskey();
  const isSupported = usePasskeySupport();
  const [isAdding, setIsAdding] = useState(false);

  const close = () => {
    setIsAdding(false);
    add.reset();
  };
  const addError = () => {
    if (!add.isError) return null;
    if (add.isPasswordWrong) return t('mfa.passwordWrong');
    if (add.isLoginOld) return t('passkeys.loginAgain');
    if (add.isAlreadyAdded) return t('passkeys.alreadyAdded');
    return t(add.isDismissed ? 'passkeys.dismissed' : 'passkeys.addFailed');
  };

  const content = () => {
    if (passkeys.isPending || mfa.isPending) {
      return (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-11 w-48" />
        </LoadingState>
      );
    }
    const failed = [passkeys, mfa].find((query) => !query.data);
    if (failed || !passkeys.data || !mfa.data) {
      return (
        <AccountError
          error={failed?.error ?? new Error('No data')}
          onRetry={() => void failed?.refetch()}
        />
      );
    }
    return (
      <>
        {passkeys.data.length === 0 ? (
          <p className="text-text-muted">{t('passkeys.empty')}</p>
        ) : (
          <ul className="flex flex-col">
            {passkeys.data.map(({ id, name, createdAt }) => {
              const label = name ?? t('passkeys.unnamed');
              return (
                <li
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium break-words">{label}</p>
                    {createdAt ? (
                      <LocalTime value={createdAt} className="text-small text-text-muted" />
                    ) : null}
                  </div>
                  <RemovePasskey id={id} name={label} />
                </li>
              );
            })}
          </ul>
        )}
        {!isSupported ? <p>{t('passkeys.unsupported')}</p> : null}
        {isSupported && !isAdding ? (
          <Button className="self-start" onClick={() => setIsAdding(true)}>
            {t('passkeys.add')}
          </Button>
        ) : null}
        {isAdding ? (
          <MfaPasswordForm
            hasPassword={mfa.data.hasPassword}
            submitLabel={t('passkeys.create')}
            isPending={add.isPending}
            error={addError()}
            onCancel={close}
            onSubmit={(input) =>
              add.mutate(input, {
                onSuccess: () => {
                  close();
                  toast.success(t('passkeys.added'));
                },
              })
            }
          />
        ) : null}
      </>
    );
  };

  return (
    <section aria-labelledby="passkeys" className="flex max-w-[65ch] flex-col gap-3">
      <h2 id="passkeys" className="text-h2 font-semibold">
        {t('passkeys.title')}
      </h2>
      <p>{t('passkeys.intro')}</p>
      {content()}
    </section>
  );
}
