import type { InputHTMLAttributes, Ref } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
  invalid?: boolean;
  /** `pill`: bo tròn hẳn, cao bằng nút cỡ `lg`. Dùng ở các trang và hộp đăng nhập. */
  shape?: 'pill';
}

export function Input({ className, invalid, shape, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-text placeholder:text-text-muted',
        shape === 'pill' && 'min-h-13 rounded-full px-5',
        invalid && 'border-danger',
        className,
      )}
      {...props}
    />
  );
}
