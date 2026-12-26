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
      {/* Ô duy nhất trên màn hình thì chữ gợi ý trong ô là đủ; trình đọc màn hình vẫn có nhãn. */}
      <FieldLabel htmlFor={id} className={onEdit ? undefined : 'sr-only'}>
        {t('login.email')}
      </FieldLabel>
      <div className="relative">
        <Input
          {...props}
          id={id}
          shape="pill"
          placeholder={t('login.emailPlaceholder')}
          type="email"
          autoComplete="username"
          readOnly={Boolean(onEdit)}
          required={!onEdit}
          invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={onEdit ? 'truncate bg-surface-muted pe-20' : undefined}
        />
        {onEdit ? (
          <button
            type="button"
            aria-label={t('login.editEmail')}
            onClick={onEdit}
            className="absolute inset-y-0 end-1 min-w-11 cursor-pointer rounded-full px-4 font-medium text-primary underline-offset-4 hover:underline"
          >
            {t('login.edit')}
          </button>
        ) : null}
      </div>
      <FieldError id={`${id}-error`}>{invalid ? t('signup.errors.email') : null}</FieldError>
    </Field>
  );
}
