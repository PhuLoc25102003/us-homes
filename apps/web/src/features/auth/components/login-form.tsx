'use client';

import { loginSchema, type LoginInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogin } from '../hooks';
import { isStaff } from '../queries';

export function LoginForm() {
  const { t } = useTranslation();
  const id = useId();
  const router = useRouter();
  const toPath = useLocalePath();
  const login = useLogin();
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const user = await login.mutateAsync(values);
      router.push(toPath(isStaff(user) ? routes.manageHomes : routes.savedHomes));
    } catch {
      /* hiển thị qua login.isError */
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-sm flex-col gap-4">
      <Field>
        <FieldLabel htmlFor={`${id}-email`}>{t('login.email')}</FieldLabel>
        <Input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
          invalid={Boolean(errors.email)}
          {...form.register('email')}
        />
        <FieldError id={`${id}-email-error`}>{errors.email?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
        <Input
          id={`${id}-password`}
          type="password"
          autoComplete="current-password"
          aria-describedby={errors.password ? `${id}-password-error` : undefined}
          invalid={Boolean(errors.password)}
          {...form.register('password')}
        />
        <FieldError id={`${id}-password-error`}>{errors.password?.message}</FieldError>
      </Field>
      <FieldError>{login.isError ? t('login.error') : null}</FieldError>
      <Button type="submit" loading={login.isPending || login.isSuccess}>
        {t('login.submit')}
      </Button>
    </form>
  );
}
