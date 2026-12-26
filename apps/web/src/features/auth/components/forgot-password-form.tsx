'use client';

import { forgotPasswordSchema, type ForgotPasswordInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useBotCheck } from '@/components/common/bot-check';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useForgotPassword } from '../hooks';

export function ForgotPasswordForm() {
  const { t } = useTranslation();
  const id = useId();
  const forgot = useForgotPassword();
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const { botCheck, withBotToken } = useBotCheck(isDirty);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await withBotToken((turnstileToken) => forgot.mutateAsync({ ...values, turnstileToken }));
    } catch {
      /* hiển thị qua forgot.isError */
    }
  });

  if (forgot.isSuccess) return <p role="status">{t('forgotPassword.sent')}</p>;
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor={`${id}-email`}>{t('login.email')}</FieldLabel>
        <Input
          shape="pill"
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          required
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
          invalid={Boolean(errors.email)}
          {...form.register('email')}
        />
        <FieldError id={`${id}-email-error`}>
          {errors.email ? t('signup.errors.email') : null}
        </FieldError>
      </Field>
      <FieldError>{forgot.isError ? t('forgotPassword.error') : null}</FieldError>
      <div>
        {botCheck}
        <Button size="lg" type="submit" loading={isSubmitting} className="w-full">
          {t('forgotPassword.submit')}
        </Button>
      </div>
    </form>
  );
}
