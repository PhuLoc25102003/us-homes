'use client';

import { mfaCodeSchema, type MfaCodeInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useFinishLogin } from '../hooks';
import { homeOf } from '../queries';
import { CodeField } from './code-field';

/** Bước hai của đăng nhập, sau mật khẩu hoặc sau Google, Apple. */
export function TwoFactorForm() {
  const { t } = useTranslation();
  const id = useId();
  const router = useRouter();
  const toPath = useLocalePath();
  const finish = useFinishLogin();
  const form = useForm<MfaCodeInput>({
    resolver: zodResolver(mfaCodeSchema),
    defaultValues: { code: '' },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      router.replace(toPath(homeOf(await finish.mutateAsync(values))));
    } catch {
      /* hiển thị qua finish.isError */
    }
  });

  if (finish.isExpired) {
    return (
      <>
        <p role="alert" className="mb-6">
          {t('twoFactor.expired')}
        </p>
        <Button size="lg" asChild className="w-full">
          <AppLink href={toPath(routes.login)}>{t('login.submit')}</AppLink>
        </Button>
      </>
    );
  }
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <CodeField
        shape="pill"
        id={`${id}-code`}
        label={t('mfa.code')}
        hint={t('twoFactor.hint')}
        error={
          form.formState.errors.code
            ? t('twoFactor.invalid')
            : finish.isCodeWrong
              ? t('mfa.codeWrong')
              : finish.isError
                ? t('mfa.failed')
                : null
        }
        {...form.register('code')}
      />
      <Button size="lg" type="submit" loading={finish.isPending || finish.isSuccess}>
        {t('login.submit')}
      </Button>
    </form>
  );
}
