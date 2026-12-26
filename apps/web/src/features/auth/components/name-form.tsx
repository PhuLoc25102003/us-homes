'use client';

import { updateMeSchema, type AuthUser, type UpdateMeInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useRename } from '../hooks';

/** Sửa tên của chính mình, cho người không có hồ sơ công khai. */
export function NameForm({ user }: { user: AuthUser }) {
  const { t } = useTranslation();
  const id = useId();
  const rename = useRename();
  const form = useForm<UpdateMeInput>({
    resolver: zodResolver(updateMeSchema),
    values: { displayName: user.displayName },
  });
  const { errors, isDirty } = form.formState;
  const error = errors.displayName
    ? t('profile.errors.name')
    : rename.isError
      ? t('settings.nameFailed')
      : null;
  return (
    <form
      noValidate
      className="flex max-w-md flex-col gap-3"
      onSubmit={form.handleSubmit((values) =>
        rename.mutate(values, { onSuccess: () => toast.success(t('settings.nameSaved')) }),
      )}
    >
      <Field>
        <FieldLabel htmlFor={id}>{t('settings.name')}</FieldLabel>
        <Input
          id={id}
          autoComplete="name"
          required
          invalid={Boolean(errors.displayName)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...form.register('displayName')}
        />
        <FieldError id={`${id}-error`}>{error}</FieldError>
      </Field>
      <Button
        type="submit"
        variant="secondary"
        className="self-start"
        loading={rename.isPending}
        disabled={!isDirty}
      >
        {t('settings.saveName')}
      </Button>
    </form>
  );
}
