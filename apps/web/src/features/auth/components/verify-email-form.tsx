'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useVerifyEmail } from '../hooks';

/** Phải bấm nút: phần mềm quét mail tự mở link thì không xác minh hộ được. */
export function VerifyEmailForm({ token }: { token: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const verify = useVerifyEmail();

  if (verify.isSuccess) {
    return (
      <>
        <p role="status" className="mb-6">
          {t('verifyEmail.done')}
        </p>
        <Button size="lg" asChild className="w-full">
          <AppLink href={toPath(routes.login)}>{t('login.submit')}</AppLink>
        </Button>
      </>
    );
  }
  return (
    <>
      <FieldError>{verify.isError ? t('verifyEmail.error') : null}</FieldError>
      <Button
        size="lg"
        className="mt-2 w-full"
        loading={verify.isPending}
        onClick={() => verify.mutate({ token })}
      >
        {t('verifyEmail.submit')}
      </Button>
    </>
  );
}
