'use client';

import { loginSchema, type AuthUser, type LoginInput, type OAuthProvider } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useLogin } from '../hooks';
import { homeOf, isStaff } from '../queries';
import { AuthBody } from './auth-body';
import { AuthMethods, OrDivider } from './auth-methods';
import { AuthSwitch, useEmailDraft, useHandedEmail } from './auth-entry';
import { AuthHeading } from './auth-heading';
import { EmailField } from './email-field';
import { LoginCodeStep } from './login-code-step';

type Step = 'email' | 'code' | 'password';

interface Props {
  /** Tới từ hộp đăng nhập, email đã nhập ở đó: mở thẳng bước mật khẩu. */
  isContinuing: boolean;
  providers: OAuthProvider[];
}

/**
 * Hỏi email, rồi mật khẩu; không nhớ thì xin mã gửi qua mail. Bước đầu không hỏi máy chủ, để
 * không ai dò được email nào có tài khoản. Các cách đăng nhập khác chỉ hiện ở bước đầu.
 */
export function LoginForm({ isContinuing, providers }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const router = useRouter();
  const toPath = useLocalePath();
  const login = useLogin();
  const draft = useEmailDraft();
  const [step, setStep] = useState<Step>(isContinuing ? 'password' : 'email');
  const hasEmail = step === 'password';
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: draft.email, password: '' },
  });
  const { errors } = form.formState;

  // Vẽ xong bước mới rồi mới đưa con trỏ vào ô của nó.
  const goTo = (next: 'email' | 'password') => {
    flushSync(() => setStep(next));
    form.setFocus(next);
  };
  useHandedEmail(isContinuing, (email) => {
    if (email) form.setValue('email', email);
    else setStep('email');
    form.setFocus(email ? 'password' : 'email');
  });
  const enter = (user: AuthUser | null) => {
    // Người mua về lại căn nhà đang xem; nhân viên vào thẳng chỗ làm việc.
    const isGoingBack = user && !isStaff(user) && draft.returnTo;
    // `replace`: bấm Back sau khi vào không quay lại form này.
    router.replace(isGoingBack || toPath(user ? homeOf(user) : routes.twoFactor));
  };
  const logIn = form.handleSubmit(async (values) => {
    try {
      enter(await login.mutateAsync(values));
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

  if (step === 'code') {
    return (
      <LoginCodeStep
        email={form.getValues('email').trim()}
        onDone={enter}
        onPassword={() => goTo('password')}
        onEdit={onEdit}
      />
    );
  }
  return (
    <>
      <AuthHeading title={t(hasEmail ? 'login.passwordTitle' : 'login.title')} />
      <AuthBody intro={t(hasEmail ? 'login.passwordIntro' : 'login.intro')}>
        {hasEmail ? null : <AuthMethods providers={providers} passkey={{}} />}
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
            <Field>
              <FieldLabel htmlFor={`${id}-password`}>{t('login.password')}</FieldLabel>
              <PasswordInput
                shape="pill"
                id={`${id}-password`}
                autoComplete="current-password"
                required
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
          <FieldError>{login.errorKey ? t(login.errorKey) : null}</FieldError>
          <Button type="submit" size="lg" loading={login.isPending || login.isSuccess}>
            {t(hasEmail ? 'login.submit' : 'login.continue')}
          </Button>
        </form>
        {hasEmail ? (
          <>
            <OrDivider />
            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              onClick={() => setStep('code')}
            >
              {t('loginCode.useCode')}
            </Button>
          </>
        ) : (
          <div className="mt-3">
            <AuthSwitch to="signup" />
          </div>
        )}
      </AuthBody>
    </>
  );
}
