'use client';

import { loginSchema, type LoginInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogin } from '../hooks';
import { homeOf } from '../queries';
import { AuthBody } from './auth-body';
import { AuthSwitch, useEmailDraft } from './auth-entry';
import { AuthHeading } from './auth-heading';
import { EmailField } from './email-field';

/**
 * Hai bước: email, rồi mật khẩu. Bước đầu không hỏi máy chủ, để không ai dò được email nào có tài
 * khoản. `children` là các cách đăng nhập khác, chỉ hiện ở bước đầu.
 */
export function LoginForm({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  const router = useRouter();
  const toPath = useLocalePath();
  const login = useLogin();
  const draft = useEmailDraft();
  const [hasEmail, setHasEmail] = useState(false);
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: draft.email, password: '' },
  });
  const { errors } = form.formState;

  // Vẽ xong bước mới rồi mới đưa con trỏ vào ô của nó.
  const goTo = (step: 'email' | 'password') => {
    flushSync(() => setHasEmail(step === 'password'));
    form.setFocus(step);
  };
  const logIn = form.handleSubmit(async (values) => {
    try {
      const user = await login.mutateAsync(values);
      router.push(toPath(user ? homeOf(user) : routes.twoFactor));
    } catch {
      /* hiển thị qua login.isError */
    }
  });
  const onSubmit = async (event: FormEvent) => {
    if (hasEmail) return logIn(event);
    event.preventDefault();
    if (await form.trigger('email', { shouldFocus: true })) goTo('password');
  };
  const onEdit = () => {
    login.reset();
    form.resetField('password');
    goTo('email');
  };

  return (
    <>
      <AuthHeading title={t(hasEmail ? 'login.passwordTitle' : 'login.title')} />
      <AuthBody intro={t(hasEmail ? 'login.passwordIntro' : 'login.intro')}>
        <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <EmailField
            id={`${id}-email`}
            invalid={Boolean(errors.email)}
            onEdit={hasEmail ? onEdit : undefined}
            {...form.register('email', {
              onChange: () => draft.setEmail(form.getValues('email')),
            })}
          />
          {hasEmail ? (
            <Field>
              <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
              <PasswordInput
                id={`${id}-password`}
                autoComplete="current-password"
                aria-describedby={errors.password ? `${id}-password-error` : undefined}
                invalid={Boolean(errors.password)}
                {...form.register('password')}
              />
              <FieldError id={`${id}-password-error`}>
                {errors.password ? t('login.passwordRequired') : null}
              </FieldError>
              <AppLink
                href={toPath(routes.forgotPassword)}
                className="inline-flex min-h-11 items-center self-start text-small underline underline-offset-4"
              >
                {t('login.forgot')}
              </AppLink>
            </Field>
          ) : null}
          <FieldError>
            {login.isUnverified ? t('login.unverified') : login.isError ? t('login.error') : null}
          </FieldError>
          <Button type="submit" loading={login.isPending || login.isSuccess}>
            {t(hasEmail ? 'login.submit' : 'login.continue')}
          </Button>
        </form>
        <div className="mt-3">
          <AuthSwitch to="signup" />
        </div>
        {hasEmail ? null : children}
      </AuthBody>
    </>
  );
}
