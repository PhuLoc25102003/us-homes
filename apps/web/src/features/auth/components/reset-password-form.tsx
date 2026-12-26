'use client';

import { PASSWORD_MIN_LENGTH, resetPasswordSchema, type ResetPasswordInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useResetPassword } from '../hooks';

export function ResetPasswordForm({ token }: { token: string }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const reset = useResetPassword();
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: '' },
  });
  const isInvalid = Boolean(form.formState.errors.password);

  if (reset.isSuccess) {
    return (
      <>
        <p role="status" className="mb-6">
          {t('resetPassword.done')}
        </p>
        <Button size="lg" asChild className="w-full">
          <AppLink href={toPath(routes.login)}>{t('login.submit')}</AppLink>
        </Button>
      </>
    );
  }
  return (
    <form
      onSubmit={form.handleSubmit((values) => reset.mutate(values))}
      noValidate
      className="flex flex-col gap-5"
    >
      <Field>
        <FieldLabel htmlFor={`${id}-password`}>{t('resetPassword.password')}</FieldLabel>
        <PasswordInput
          shape="pill"
          id={`${id}-password`}
          autoComplete="new-password"
          required
          aria-describedby={`${id}-password-hint`}
          invalid={isInvalid}
          {...form.register('password')}
        />
        {isInvalid ? (
          <FieldError id={`${id}-password-hint`}>
            {t('signup.errors.password', { count: PASSWORD_MIN_LENGTH })}
          </FieldError>
        ) : (
          <p id={`${id}-password-hint`} className="text-small text-text-muted">
            {t('signup.passwordHint', { count: PASSWORD_MIN_LENGTH })}
          </p>
        )}
      </Field>
      <FieldError>
        {reset.isLinkInvalid
          ? t('resetPassword.linkInvalid')
          : reset.isError
            ? t('resetPassword.error')
            : null}
      </FieldError>
      <Button size="lg" type="submit" loading={reset.isPending}>
        {t('resetPassword.submit')}
      </Button>
    </form>
  );
}
