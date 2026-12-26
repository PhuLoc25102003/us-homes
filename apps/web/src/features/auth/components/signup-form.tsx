'use client';

import {
  PASSWORD_MIN_LENGTH,
  registerSchema,
  type OAuthProvider,
  type RegisterInput,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useBotCheck } from '@/components/common/bot-check';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { cn } from '@/lib/utils';
import { useSignup } from '../hooks';
import { AuthBody } from './auth-body';
import { AuthMethods } from './auth-methods';
import { AuthSwitch, useEmailDraft, useHandedEmail } from './auth-entry';
import { AuthHeading } from './auth-heading';
import { EmailField } from './email-field';
import { LegalNote } from './legal-note';

interface Props {
  /** Tới từ hộp đăng ký, email đã nhập ở đó: mở thẳng bước hai. */
  isContinuing: boolean;
  providers: OAuthProvider[];
}

/** Hai bước như `LoginForm`: email, rồi tên và mật khẩu. */
export function SignupForm({ isContinuing, providers }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const signup = useSignup();
  const draft = useEmailDraft();
  const [hasEmail, setHasEmail] = useState(isContinuing);
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', email: draft.email, password: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const { botCheck, withBotToken } = useBotCheck(hasEmail);

  // Vẽ xong bước mới rồi mới đưa con trỏ vào ô của nó.
  const goTo = (step: 'email' | 'displayName') => {
    flushSync(() => setHasEmail(step === 'displayName'));
    form.setFocus(step);
  };
  useHandedEmail(isContinuing, (email) => {
    if (email) form.setValue('email', email);
    else setHasEmail(false);
    form.setFocus(email ? 'displayName' : 'email');
  });
  const signUp = form.handleSubmit(async (values) => {
    try {
      await withBotToken((turnstileToken) => signup.mutateAsync({ ...values, turnstileToken }));
    } catch {
      /* hiển thị qua signup.isError */
    }
  });
  const onSubmit = async (event: FormEvent) => {
    if (hasEmail) return signUp(event);
    event.preventDefault();
    if (await form.trigger('email', { shouldFocus: true })) goTo('displayName');
  };
  const onEdit = () => {
    signup.reset();
    goTo('email');
  };

  if (signup.isSuccess) {
    return (
      <div role="status">
        <AuthHeading title={t('signup.checkEmail')} />
        <p className="mt-3 text-center text-text-muted">{t('signup.checkEmailHint')}</p>
      </div>
    );
  }

  return (
    <>
      <AuthHeading title={t(hasEmail ? 'signup.detailsTitle' : 'signup.title')} />
      <AuthBody intro={t(hasEmail ? 'signup.detailsIntro' : 'signup.intro')}>
        {hasEmail ? null : <AuthMethods providers={providers} />}
        <form
          method="post"
          onSubmit={onSubmit}
          noValidate
          className={cn('flex flex-col', hasEmail ? 'gap-5' : 'gap-3')}
        >
          <EmailField
            id={`${id}-email`}
            invalid={Boolean(errors.email)}
            onEdit={hasEmail ? onEdit : undefined}
            {...form.register('email', {
              onChange: () => draft.setEmail(form.getValues('email')),
            })}
          />
          {hasEmail ? (
            <>
              <Field>
                <FieldLabel htmlFor={`${id}-displayName`}>{t('signup.name')}</FieldLabel>
                <Input
                  shape="pill"
                  id={`${id}-displayName`}
                  autoComplete="name"
                  required
                  invalid={Boolean(errors.displayName)}
                  aria-describedby={errors.displayName ? `${id}-displayName-error` : undefined}
                  {...form.register('displayName')}
                />
                <FieldError id={`${id}-displayName-error`}>
                  {errors.displayName ? t('signup.errors.displayName') : null}
                </FieldError>
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
                <PasswordInput
                  shape="pill"
                  id={`${id}-password`}
                  autoComplete="new-password"
                  required
                  invalid={Boolean(errors.password)}
                  aria-describedby={`${id}-password-hint`}
                  {...form.register('password')}
                />
                {errors.password ? (
                  <FieldError id={`${id}-password-hint`}>
                    {t('signup.errors.password', { count: PASSWORD_MIN_LENGTH })}
                  </FieldError>
                ) : (
                  <p id={`${id}-password-hint`} className="text-small text-text-muted">
                    {t('signup.passwordHint', { count: PASSWORD_MIN_LENGTH })}
                  </p>
                )}
              </Field>
            </>
          ) : null}
          <FieldError>{signup.isError ? t('signup.error') : null}</FieldError>
          {hasEmail ? botCheck : null}
          <Button type="submit" size="lg" loading={isSubmitting}>
            {t(hasEmail ? 'signup.submit' : 'login.continue')}
          </Button>
        </form>
        <div className="mt-3">
          <AuthSwitch to="login" />
        </div>
        <div className="mt-6">
          <LegalNote />
        </div>
      </AuthBody>
    </>
  );
}
