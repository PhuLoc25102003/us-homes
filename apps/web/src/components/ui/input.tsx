import type { InputHTMLAttributes, Ref } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
  invalid?: boolean;
  /** `line`: chỉ có đường kẻ dưới, cho form nằm thẳng trên nền trang. */
  variant?: 'box' | 'line';
}

export function Input({ className, invalid, variant = 'box', ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        'min-h-11 w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body text-text placeholder:text-text-muted',
        // Hoãn đổi nền mãi mãi, để ô được tự điền không hiện hộp màu của trình duyệt.
        variant === 'line' &&
          'min-h-12 rounded-none border-0 border-b bg-transparent px-0 text-h3 autofill:transition-[background-color] autofill:delay-[99999s]',
        invalid && 'border-danger',
        className,
      )}
      {...props}
    />
  );
}
