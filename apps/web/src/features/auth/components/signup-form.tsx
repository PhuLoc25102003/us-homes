'use client';

import { PASSWORD_MIN_LENGTH, registerSchema, type RegisterInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, ViewTransition } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { useBotCheck } from '@/components/common/bot-check';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useSignup } from '../hooks';
import { useEmailDraft } from './auth-entry';

const LEGAL_LINK = 'inline-flex min-h-11 items-center text-text underline underline-offset-4';

type FieldName = 'displayName' | 'email' | 'password';

export function SignupForm() {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const signup = useSignup();
  const draft = useEmailDraft();
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: draft.email, password: '' },
  });
  const { errors, isDirty, isSubmitting } = form.formState;
  const { botCheck, withBotToken } = useBotCheck(isDirty);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await withBotToken((turnstileToken) => signup.mutateAsync({ ...values, turnstileToken }));
    } catch {
      /* hiển thị qua signup.isError */
    }
  });

  const control = (name: FieldName) => ({
    id: `${id}-${name}`,
    invalid: Boolean(errors[name]),
    ...form.register(name, {
      onChange: () => draft.setEmail(form.getValues('email')),
    }),
  });
  const describedBy = (name: FieldName) => (errors[name] ? `${id}-${name}-error` : undefined);
  const error = (name: FieldName) => (
    <FieldError id={`${id}-${name}-error`}>
      {errors[name] ? t(`signup.errors.${name}`, { count: PASSWORD_MIN_LENGTH }) : null}
    </FieldError>
  );

  if (signup.isSuccess) {
    return (
      <div role="status">
        <p className="font-medium">{t('signup.checkEmail')}</p>
        <p className="mt-2 text-text-muted">{t('signup.checkEmailHint')}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <ViewTransition name="auth-email" share="auth-part auth-tail" default="none">
        <div className="flex flex-col gap-5">
          <Field>
            <FieldLabel htmlFor={`${id}-displayName`}>{t('signup.name')}</FieldLabel>
            <Input
              variant="line"
              autoComplete="name"
              aria-describedby={describedBy('displayName')}
              {...control('displayName')}
            />
            {error('displayName')}
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-email`}>{t('login.email')}</FieldLabel>
            <Input
              variant="line"
              type="email"
              autoComplete="email"
              aria-describedby={describedBy('email')}
              {...control('email')}
            />
            {error('email')}
          </Field>
        </div>
      </ViewTransition>
      <ViewTransition name="auth-password" share="auth-part" default="none">
        <Field>
          <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
          <PasswordInput
            variant="line"
            autoComplete="new-password"
            aria-describedby={describedBy('password') ?? `${id}-password-hint`}
            {...control('password')}
          />
          {errors.password ? (
            error('password')
          ) : (
            <p id={`${id}-password-hint`} className="text-small text-text-muted">
              {t('signup.passwordHint', { count: PASSWORD_MIN_LENGTH })}
            </p>
          )}
        </Field>
      </ViewTransition>
      <FieldError>{signup.isError ? t('signup.error') : null}</FieldError>
      <div>
        {botCheck}
        <ViewTransition name="auth-submit" share="auth-part" default="none">
          <Button type="submit" loading={isSubmitting} className="mt-2 w-full">
            {t('signup.submit')}
          </Button>
        </ViewTransition>
        <ViewTransition name="auth-more" share="auth-part" default="none">
          <div className="mt-4 text-small text-text-muted">
            <p>{t('signup.legal')}</p>
            <p className="flex flex-wrap gap-x-5">
              <AppLink href={toPath(routes.terms)} className={LEGAL_LINK}>
                {t('legal.terms')}
              </AppLink>
              <AppLink href={toPath(routes.privacy)} className={LEGAL_LINK}>
                {t('legal.privacy')}
              </AppLink>
            </p>
          </div>
        </ViewTransition>
      </div>
    </form>
  );
}
