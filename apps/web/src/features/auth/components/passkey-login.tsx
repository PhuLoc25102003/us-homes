'use client';

import { KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { ViewTransition } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useLocalePath } from '@/lib/use-locale-path';
import { usePasskeyLogin } from '../hooks';
import { homeOf } from '../queries';
import { usePasskeySupport } from '../use-passkey-support';

/** Ẩn khi trình duyệt không có passkey. */
export function PasskeyLogin() {
  const { t } = useTranslation();
  const router = useRouter();
  const toPath = useLocalePath();
  const login = usePasskeyLogin();
  if (!usePasskeySupport()) return null;

  const onClick = () =>
    login.mutate(undefined, { onSuccess: (user) => router.push(toPath(homeOf(user))) });

  return (
    <ViewTransition name="auth-more" share="auth-part" default="none">
      <div className="mt-3 flex flex-col gap-3">
        <Button variant="secondary" loading={login.isPending || login.isSuccess} onClick={onClick}>
          <KeyRound aria-hidden className="size-5" />
          {t('passkeys.logIn')}
        </Button>
        <FieldError>
          {login.isError && !login.isDismissed ? t('passkeys.logInFailed') : null}
        </FieldError>
      </div>
    </ViewTransition>
  );
}
