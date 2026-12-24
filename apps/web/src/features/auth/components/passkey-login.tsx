'use client';

import { KeyRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useLocalePath } from '@/lib/use-locale-path';
import { usePasskeyLogin } from '../hooks';
import { homeOf } from '../queries';

/** Chỉ hiện khi trình duyệt có passkey. Không có `onDone` thì vào xong mở trang của người đó. */
export function PasskeyLogin({ onDone }: { onDone?: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const toPath = useLocalePath();
  const login = usePasskeyLogin();

  const onClick = () =>
    login.mutate(undefined, {
      onSuccess: (user) => (onDone ? onDone() : router.replace(toPath(homeOf(user)))),
    });

  return (
    <>
      <Button
        variant="secondary"
        size="lg"
        loading={login.isPending || login.isSuccess}
        onClick={onClick}
      >
        <KeyRound aria-hidden className="size-5" />
        {t('passkeys.logIn')}
      </Button>
      <FieldError>
        {login.isError && !login.isDismissed ? t('passkeys.logInFailed') : null}
      </FieldError>
    </>
  );
}
