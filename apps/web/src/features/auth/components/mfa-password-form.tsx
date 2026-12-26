'use client';

import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';

/** Hỏi lại mật khẩu trước khi đổi cách đăng nhập. Người chỉ dùng Google, Apple thì không có để hỏi. */
export function MfaPasswordForm({
  hasPassword,
  submitLabel,
  isPending,
  error,
  onSubmit,
  onCancel,
}: {
  hasPassword: boolean;
  submitLabel: string;
  isPending: boolean;
  error: string | null;
  onSubmit: (input: { password?: string }) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [password, setPassword] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(hasPassword ? { password } : {});
  };
  return (
    <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
      {hasPassword ? (
        <Field>
          <FieldLabel htmlFor={id}>{t('mfa.password')}</FieldLabel>
          <PasswordInput
            id={id}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </Field>
      ) : null}
      <FieldError id={`${id}-error`}>{error}</FieldError>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={isPending} disabled={hasPassword && !password}>
          {submitLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t('mfa.cancel')}
        </Button>
      </div>
    </form>
  );
}
