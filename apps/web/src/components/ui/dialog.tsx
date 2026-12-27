'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from './button';

/** Hộp thoại, theo shadcn/ui. Radix lo giữ focus, phím Esc và ARIA. */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

/**
 * Hộp giữa màn hình, trang phía sau mờ đi. Bấm ra ngoài là đóng. Bề rộng theo nội dung: mặc định cho
 * form vài ô, `max-w-3xl` khi chia hai cột, `max-w-md` cho đăng nhập.
 *
 * Có sẵn nút đóng ở góc: trên điện thoại khó biết là bấm ra ngoài được. Hộp tự đặt nút đóng thì truyền
 * `hasClose={false}`.
 */
export function DialogContent({
  children,
  className,
  hasClose = true,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { hasClose?: boolean }) {
  const { t } = useTranslation();
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="modal-fade fixed inset-0 z-40 bg-overlay" />
      <DialogPrimitive.Content
        className={cn(
          'modal-panel fixed inset-0 z-40 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain scrollbar-gutter-both rounded-2xl border border-border bg-surface px-6 py-8 shadow-md outline-none sm:px-10 sm:py-9',
          hasClose && '[&>h2]:pe-8',
          className,
        )}
        {...props}
      >
        {children}
        {/* Cuối cùng trong thứ tự Tab: vào hộp là gặp ngay nội dung. */}
        {hasClose ? (
          <DialogClose asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('login.close')}
              className="absolute end-3 top-3 sm:end-4 sm:top-4"
            >
              <X aria-hidden className="size-5" />
            </Button>
          </DialogClose>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** Ngăn kéo: điện thoại trượt lên từ đáy, màn rộng trượt vào từ mép cuối. Có sẵn nút đóng. */
export function SheetContent({
  children,
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  const { t } = useTranslation();
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="modal-fade fixed inset-0 z-40 bg-overlay" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className={cn(
          'sheet-panel fixed inset-x-0 bottom-0 z-40 flex max-h-[88dvh] flex-col overflow-y-auto overscroll-contain scrollbar-gutter-stable rounded-t-2xl bg-surface shadow-md outline-none sm:inset-x-auto sm:inset-y-0 sm:end-0 sm:max-h-none sm:w-full sm:max-w-md sm:rounded-none',
          className,
        )}
        {...props}
      >
        {children}
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('login.close')}
            className="absolute end-3 top-3"
          >
            <X aria-hidden className="size-5" />
          </Button>
        </DialogClose>
      </DialogPrimitive.Content>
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
        className={cn('modal-fade fixed inset-0 z-40 flex flex-col bg-bg text-text', className)}
        {...props}
      />
    </DialogPrimitive.Portal>
  );
}
