import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Khung một trường của form, theo `Field` của shadcn/ui: nhãn, ô nhập, lỗi. */
export function Field({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-col gap-1', className)} {...props} />;
}

export function FieldLabel({ className, ...props }: ComponentProps<'label'>) {
  return <label className={cn('text-small font-medium', className)} {...props} />;
}

/** Không có nội dung thì không render, nên truyền thẳng `errors.x?.message`. */
export function FieldError({ className, children, ...props }: ComponentProps<'p'>) {
  if (!children) return null;
  return (
    <p role="alert" className={cn('text-small text-danger', className)} {...props}>
      {children}
    </p>
  );
}
