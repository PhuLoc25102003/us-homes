'use client';

import type { ComponentProps } from 'react';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

/** Ô nhập mã xác thực hai lớp. `one-time-code` để điện thoại tự gợi ý mã. */
export function CodeField({
  id,
  label,
  hint,
  error,
  ...props
}: { id: string; label: string; hint?: string; error?: string | null } & ComponentProps<
  typeof Input
>) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        placeholder=" "
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={`${id}-hint`}
        invalid={Boolean(error)}
        {...props}
      />
      {error ? (
        <FieldError id={`${id}-hint`}>{error}</FieldError>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-small text-text-muted">
          {hint}
        </p>
      ) : null}
    </Field>
  );
}
