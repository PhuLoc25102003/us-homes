import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** `select` của trình duyệt: nhẹ, và trên điện thoại mở bộ chọn của hệ điều hành. */
export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-text',
        className,
      )}
      {...props}
    />
  );
}
