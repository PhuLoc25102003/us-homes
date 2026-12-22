'use client';

import { loginSchema, type LoginInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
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
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor={`${id}-email`}>{t('login.email')}</FieldLabel>
        <Input
          id={`${id}-email`}
          type="email"
          // Để CSS biết ô đã có chữ (`:placeholder-shown`), xem layout của nhóm trang này.
          placeholder=" "
          autoComplete="email"
          aria-describedby={errors.email ? `${id}-email-error` : undefined}
          invalid={Boolean(errors.email)}
          {...form.register('email')}
        />
        <FieldError id={`${id}-email-error`}>{errors.email?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
        <PasswordInput
          id={`${id}-password`}
          placeholder=" "
          autoComplete="current-password"
          aria-describedby={errors.password ? `${id}-password-error` : undefined}
          invalid={Boolean(errors.password)}
          {...form.register('password')}
        />
        <FieldError id={`${id}-password-error`}>{errors.password?.message}</FieldError>
      </Field>
      <AppLink
        href={toPath(routes.forgotPassword)}
        className="-my-3 inline-flex min-h-11 items-center self-start text-small underline underline-offset-4"
      >
        {t('login.forgot')}
      </AppLink>
      <FieldError>
        {login.isUnverified ? t('login.unverified') : login.isError ? t('login.error') : null}
      </FieldError>
      <Button type="submit" loading={login.isPending || login.isSuccess} className="mt-2">
        {t('login.submit')}
      </Button>
    </form>
  );
}
