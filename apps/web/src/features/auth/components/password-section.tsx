'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { SettingsSection } from '@/components/common/settings-section';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { useMfa, useSendPasswordLink } from '../hooks';
import { ChangePasswordForm } from './change-password-form';

/** Đổi mật khẩu, hoặc nhận link đặt mật khẩu nếu chỉ đăng nhập bằng Google, Apple. */
export function PasswordSection({ email }: { email: string }) {
  const { t } = useTranslation();
  const mfa = useMfa();
  const link = useSendPasswordLink();
  const [isChanging, setIsChanging] = useState(false);

  const content = () => {
    if (mfa.isPending) {
      return (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-11 w-48" />
        </LoadingState>
      );
    }
    if (!mfa.data) return <AccountError error={mfa.error} onRetry={() => void mfa.refetch()} />;
    if (mfa.data.hasPassword) {
      return (
        <>
          <p>{t('password.intro')}</p>
          {isChanging ? (
            <ChangePasswordForm onClose={() => setIsChanging(false)} />
          ) : (
            <Button variant="secondary" className="self-start" onClick={() => setIsChanging(true)}>
              {t('password.change')}
            </Button>
          )}
        </>
      );
    }
    return (
      <>
        <p>{t('password.none')}</p>
        {link.isSuccess ? (
          <p role="status">{t('password.linkSent', { email })}</p>
        ) : (
          <Button
            variant="secondary"
            className="self-start"
            loading={link.isPending}
            onClick={() => link.mutate()}
          >
            {t('password.sendLink')}
          </Button>
        )}
        <FieldError>{link.isError ? t('password.linkFailed') : null}</FieldError>
      </>
    );
  };

  return (
    <SettingsSection id="password" title={t('password.title')}>
      {content()}
    </SettingsSection>
  );
}
