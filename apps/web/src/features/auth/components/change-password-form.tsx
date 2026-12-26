'use client';

import { changePasswordSchema, PASSWORD_MIN_LENGTH } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { useChangePassword } from '../hooks';

const schema = changePasswordSchema.omit({ locale: true });

export function ChangePasswordForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const change = useChangePassword();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const { errors } = form.formState;
  return (
    <form
      noValidate
      className="flex max-w-md flex-col gap-4"
      onSubmit={form.handleSubmit((values) =>
        change.mutate(values, {
          onSuccess: () => {
            onClose();
            toast.success(t('password.changed'));
          },
        }),
      )}
    >
      <Field>
        <FieldLabel htmlFor={`${id}-current`}>{t('mfa.password')}</FieldLabel>
        <PasswordInput
          id={`${id}-current`}
          autoComplete="current-password"
          required
          invalid={Boolean(errors.currentPassword)}
          aria-describedby={errors.currentPassword ? `${id}-current-error` : undefined}
          {...form.register('currentPassword')}
        />
        <FieldError id={`${id}-current-error`}>
          {errors.currentPassword ? t('password.currentMissing') : null}
        </FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-new`}>{t('resetPassword.password')}</FieldLabel>
        <PasswordInput
          id={`${id}-new`}
          autoComplete="new-password"
          required
          invalid={Boolean(errors.newPassword)}
          aria-describedby={`${id}-new-hint`}
          {...form.register('newPassword')}
        />
        {errors.newPassword ? (
          <FieldError id={`${id}-new-hint`}>
            {t('signup.errors.password', { count: PASSWORD_MIN_LENGTH })}
          </FieldError>
        ) : (
          <p id={`${id}-new-hint`} className="text-small text-text-muted">
            {t('signup.passwordHint', { count: PASSWORD_MIN_LENGTH })}
          </p>
        )}
      </Field>
      <FieldError>{change.errorKey ? t(change.errorKey) : null}</FieldError>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={change.isPending}>
          {t('password.save')}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          {t('mfa.cancel')}
        </Button>
      </div>
    </form>
  );
}
