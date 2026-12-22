'use client';

import { loginCodeSchema, type AuthUser, type LoginCodeInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useBotCheck } from '@/components/common/bot-check';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useLoginWithCode, useSendLoginCode } from '../hooks';
import { AuthBody } from './auth-body';
import { AuthHeading } from './auth-heading';
import { OrDivider } from './auth-methods';
import { CodeField } from './code-field';

interface Props {
  /** Trống trong lần vẽ đầu, khi email còn đang được nhận từ hộp đăng nhập. */
  email: string;
  /** `null` là còn phải nhập mã xác thực hai lớp. */
  onDone: (user: AuthUser | null) => void;
  onPassword: () => void;
  onEdit: () => void;
}

/** Mở ra là gửi mã vào hộp thư. Mật khẩu là cách phụ, cho người không mở được mail. */
export function LoginCodeStep({ email, onDone, onPassword, onEdit }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const send = useSendLoginCode();
  const login = useLoginWithCode();
  const { botCheck, withBotToken } = useBotCheck(true);
  const form = useForm<LoginCodeInput>({
    resolver: zodResolver(loginCodeSchema),
    values: { email, code: '' },
  });

  const sendCode = async () => {
    login.reset();
    form.setFocus('code');
    try {
      await withBotToken((turnstileToken) => send.mutateAsync({ email, turnstileToken }));
    } catch {
      /* hiển thị qua send.errorKey */
    }
  };
  const sentTo = useRef('');
  useEffect(() => {
    if (!email || sentTo.current === email) return;
    sentTo.current = email;
    void sendCode();
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      onDone(await login.mutateAsync(values));
    } catch {
      /* hiển thị qua login.errorKey */
    }
  });
  const error = form.formState.errors.code ? 'loginCode.invalid' : login.errorKey;

  return (
    <>
      <AuthHeading title={t('loginCode.title')} />
      <AuthBody intro={t('loginCode.intro', { email })}>
        <form method="post" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <CodeField
            shape="pill"
            id={`${id}-code`}
            inputMode="numeric"
            label={t('loginCode.code')}
            error={error ? t(error) : null}
            {...form.register('code')}
          />
          <Button type="submit" size="lg" loading={login.isPending || login.isSuccess}>
            {t('login.continue')}
          </Button>
        </form>
        <div className="mt-3 flex flex-col">
          {botCheck}
          <Button variant="ghost" onClick={sendCode} loading={send.isPending}>
            {t('loginCode.resend')}
          </Button>
          <FieldError>{send.errorKey ? t(send.errorKey) : null}</FieldError>
          <p role="status" className="text-center text-small text-text-muted">
            {send.isSuccess ? t('loginCode.sent') : null}
          </p>
        </div>
        <OrDivider />
        <Button variant="secondary" size="lg" className="w-full" onClick={onPassword}>
          {t('loginCode.usePassword')}
        </Button>
        <Button variant="ghost" className="mt-3 w-full" onClick={onEdit}>
          {t('loginCode.changeEmail')}
        </Button>
      </AuthBody>
    </>
  );
}
