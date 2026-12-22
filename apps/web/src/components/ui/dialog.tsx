'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Hộp thoại phủ kín màn hình, theo shadcn/ui. Radix lo giữ focus, phím Esc và ARIA. */
export const Dialog = DialogPrimitive.Root;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;

export function FullScreenDialogContent({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className={cn('on-brand fixed inset-0 z-40 flex flex-col', className)}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}
