'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Hộp thoại, theo shadcn/ui. Radix lo giữ focus, phím Esc và ARIA. */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

/**
 * Hộp giữa màn hình, trang phía sau mờ đi. Bấm ra ngoài là đóng. Bề rộng theo nội dung: mặc định cho
 * form vài ô, `max-w-3xl` khi chia hai cột, `max-w-md` cho đăng nhập.
 */
export function DialogContent({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="modal-fade fixed inset-0 z-40 bg-overlay" />
      <DialogPrimitive.Content
        className={cn(
          'modal-panel fixed inset-0 z-40 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface px-6 py-8 shadow-md outline-none sm:px-10 sm:py-9',
          className,
        )}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}

/** Phủ kín màn hình. */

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
