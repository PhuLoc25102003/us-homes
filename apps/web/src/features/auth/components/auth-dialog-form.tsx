'use client';

import { loginSchema, type OAuthProvider } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useEffectEvent, useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { AuthMode } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { leaveHandoff, SECOND_STEP } from '../email-handoff';
import { oauthStartUrl } from '../queries';
import { forgetAccount, noteMethod, type RememberedAccount } from '../remembered-accounts';
import { AccountChooser } from './account-chooser';
import { AuthMethods } from './auth-methods';
import { EmailField } from './email-field';
import { LegalNote } from './legal-note';

const emailSchema = loginSchema.pick({ email: true });

export interface AuthDialogFormProps {
  providers: OAuthProvider[];
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  /** Tài khoản để chọn lại. Trống thì hiện các cách đăng nhập. */
  accounts: RememberedAccount[];
  onAccountsChange: (accounts: RememberedAccount[]) => void;
  /** Gọi khi phần này đã hiện, để hộp đưa con trỏ vào ô email. */
  onReady: () => void;
  onDone: () => void;
}

/** Phần dưới tiêu đề của `AuthDialog`, chỉ tải khi có người mở hộp. */
export default function AuthDialogForm({
  providers,
  mode,
  onModeChange,
  accounts,
  onAccountsChange,
  onReady,
  onDone,
}: AuthDialogFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const locale = useLocale();
  const toPath = useLocalePath();
  const other = mode === 'login' ? 'signup' : 'login';
  const form = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } });
  const { errors, isSubmitSuccessful } = form.formState;

  const ready = useEffectEvent(onReady);
  useEffect(() => ready(), []);

  const goToPassword = (email: string) => {
    leaveHandoff({ email, returnTo: window.location.pathname + window.location.search });
    // Tải hẳn trang mới để nhận CSP có nonce; `router.push` giữ CSP của trang đang đứng.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${toPath(routes[mode])}?${SECOND_STEP}`);
  };

  if (accounts.length > 0) {
    return (
      <AccountChooser
        accounts={accounts}
        onPick={({ email, method }) => {
          // Hãng đã bị tắt thì vẫn còn đường mật khẩu, kèm link quên mật khẩu.
          if (method === 'email' || !providers.includes(method)) {
            goToPassword(email);
            return;
          }
          noteMethod(method);
          window.location.assign(oauthStartUrl(method, locale));
        }}
        onForget={(email) => onAccountsChange(forgetAccount(email))}
        onOther={() => onAccountsChange([])}
        onCreate={() => onModeChange('signup')}
      />
    );
  }
  return (
    <>
      <AuthMethods providers={providers} passkey={mode === 'login' ? { onDone } : undefined} />
      <form
        onSubmit={form.handleSubmit(({ email }) => goToPassword(email))}
        noValidate
        className="flex flex-col gap-3"
      >
        <EmailField
          id={`${id}-email`}
          invalid={Boolean(errors.email)}
          {...form.register('email')}
        />
        <Button type="submit" size="lg" loading={isSubmitSuccessful}>
          {t('login.continue')}
        </Button>
      </form>
      <p className="mt-4 text-center text-text-muted">
        {t(mode === 'login' ? 'login.noAccount' : 'signup.haveAccount')}{' '}
        <button
          type="button"
          onClick={() => onModeChange(other)}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-sm font-medium text-text underline underline-offset-4"
        >
          {t(`${other}.title`)}
        </button>
      </p>
      {mode === 'signup' ? <LegalNote /> : null}
    </>
  );
}
