'use client';

import { loginSchema, type LoginInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogin } from '../hooks';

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
      await login.mutateAsync(values);
      router.push(toPath('/account/saved'));
    } catch {
      /* hiển thị qua login.isError */
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-sm flex-col gap-4">
      <label className="flex flex-col gap-1 text-small font-medium" htmlFor={`${id}-email`}>
        {t('login.email')}
        <Input
          id={`${id}-email`}
          type="email"
          autoComplete="email"
          invalid={Boolean(errors.email)}
          {...form.register('email')}
        />
        {errors.email ? (
          <span role="alert" className="text-danger">
            {errors.email.message}
          </span>
        ) : null}
      </label>
      <label className="flex flex-col gap-1 text-small font-medium" htmlFor={`${id}-password`}>
        {t('login.password')}
        <Input
          id={`${id}-password`}
          type="password"
          autoComplete="current-password"
          invalid={Boolean(errors.password)}
          {...form.register('password')}
        />
        {errors.password ? (
          <span role="alert" className="text-danger">
            {errors.password.message}
          </span>
        ) : null}
      </label>
      {login.isError ? (
        <p role="alert" className="text-small text-danger">
          {t('login.error')}
        </p>
      ) : null}
      <Button type="submit" loading={login.isPending}>
        {t('login.submit')}
      </Button>
    </form>
  );
}
