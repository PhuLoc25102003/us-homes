'use client';

import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface Props extends Omit<ComponentProps<typeof Input>, 'id' | 'type' | 'readOnly'> {
  id: string;
  /** Có thì ô bị khoá, kèm nút quay lại sửa: bước nhập mật khẩu. */
  onEdit?: () => void;
}

/** Email của đăng nhập và đăng ký. Bước sau vẫn giữ ô này để trình quản lý mật khẩu đọc được. */
export function EmailField({ id, invalid, onEdit, ...props }: Props) {
  const { t } = useTranslation();
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('login.email')}</FieldLabel>
      <div className="relative">
        <Input
          {...props}
          id={id}
          type="email"
          autoComplete="username"
          readOnly={Boolean(onEdit)}
          invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={onEdit ? 'truncate bg-surface-muted pr-20' : undefined}
        />
        {onEdit ? (
          <button
            type="button"
            aria-label={t('login.editEmail')}
            onClick={onEdit}
            className="absolute inset-y-0 right-0 min-w-11 cursor-pointer rounded-md px-3 font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('login.edit')}
          </button>
        ) : null}
      </div>
      <FieldError id={`${id}-error`}>{invalid ? t('signup.errors.email') : null}</FieldError>
    </Field>
  );
}
