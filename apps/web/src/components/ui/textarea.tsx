import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Textarea({
  className,
  invalid,
  ...props
}: ComponentProps<'textarea'> & { invalid?: boolean }) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={cn(
        'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-text placeholder:text-text-muted',
        invalid && 'border-danger',
        className,
      )}
      {...props}
    />
  );
}
