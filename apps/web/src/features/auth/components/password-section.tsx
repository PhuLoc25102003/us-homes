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

  const change = (
    <Button variant="secondary" onClick={() => setIsChanging(true)}>
      {t('password.change')}
    </Button>
  );
  const sendLink = (
    <Button variant="secondary" loading={link.isPending} onClick={() => link.mutate()}>
      {t('password.sendLink')}
    </Button>
  );
  const content = () => {
    if (mfa.isPending) {
      return (
        <LoadingState label={t('states.loading')}>
          <Skeleton className="h-11 w-48" />
        </LoadingState>
      );
    }
    if (!mfa.data) return <AccountError error={mfa.error} onRetry={() => void mfa.refetch()} />;
    if (isChanging) return <ChangePasswordForm onClose={() => setIsChanging(false)} />;
    if (link.isSuccess) return <p role="status">{t('password.linkSent', { email })}</p>;
    return link.isError ? <FieldError>{t('password.linkFailed')}</FieldError> : null;
  };
  const action = () => {
    if (!mfa.data || isChanging || link.isSuccess) return null;
    return mfa.data.hasPassword ? change : sendLink;
  };

  return (
    <SettingsSection
      id="password"
      title={t('password.title')}
      hint={t(mfa.data?.hasPassword === false ? 'password.none' : 'password.intro')}
      action={action()}
    >
      {content()}
    </SettingsSection>
  );
}
