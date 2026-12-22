'use client';

import { loginSchema, type LoginInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId, ViewTransition } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogin } from '../hooks';
import { homeOf } from '../queries';
import { useEmailDraft } from './auth-entry';

export function LoginForm() {
  const { t } = useTranslation();
  const id = useId();
  const router = useRouter();
  const toPath = useLocalePath();
  const login = useLogin();
  const draft = useEmailDraft();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: draft.email, password: '' },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const user = await login.mutateAsync(values);
      router.push(toPath(user ? homeOf(user) : routes.twoFactor));
    } catch {
      /* hiển thị qua login.isError */
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <ViewTransition name="auth-email" share="auth-part auth-tail" default="none">
        <Field>
          <FieldLabel htmlFor={`${id}-email`}>{t('login.email')}</FieldLabel>
          <Input
            variant="line"
            id={`${id}-email`}
            type="email"
            autoComplete="email"
            aria-describedby={errors.email ? `${id}-email-error` : undefined}
            invalid={Boolean(errors.email)}
            {...form.register('email', {
              onChange: () => draft.setEmail(form.getValues('email')),
            })}
          />
          <FieldError id={`${id}-email-error`}>{errors.email?.message}</FieldError>
        </Field>
      </ViewTransition>
      {/* Link nằm sau ô mật khẩu trong thứ tự Tab, nhưng hiện cùng hàng với nhãn. */}
      <ViewTransition name="auth-password" share="auth-part" default="none">
        <Field className="-mt-5 grid grid-cols-[1fr_auto]">
          <FieldLabel htmlFor={`${id}-password`} className="self-end">
            {t('login.password')}
          </FieldLabel>
          <div className="col-span-2 row-start-2">
            <PasswordInput
              variant="line"
              id={`${id}-password`}
              autoComplete="current-password"
              aria-describedby={errors.password ? `${id}-password-error` : undefined}
              invalid={Boolean(errors.password)}
              {...form.register('password')}
            />
          </div>
          <FieldError id={`${id}-password-error`} className="col-span-2 row-start-3">
            {errors.password?.message}
          </FieldError>
          <AppLink
            href={toPath(routes.forgotPassword)}
            className="col-start-2 row-start-1 inline-flex min-h-11 items-end text-small text-text-muted underline underline-offset-4 hover:text-text"
          >
            {t('login.forgot')}
          </AppLink>
        </Field>
      </ViewTransition>
      <FieldError>
        {login.isUnverified ? t('login.unverified') : login.isError ? t('login.error') : null}
      </FieldError>
      <ViewTransition name="auth-submit" share="auth-part" default="none">
        <Button type="submit" loading={login.isPending || login.isSuccess}>
          {t('login.submit')}
        </Button>
      </ViewTransition>
    </form>
  );
}
