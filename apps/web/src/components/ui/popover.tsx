'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Khung chung của mọi bảng mở ra từ nút, kể cả danh sách của `Select`. */
export const PANEL =
  'z-20 rounded-lg border border-border bg-surface text-text shadow-md transition-[scale,translate] duration-200 ease-out starting:-translate-y-1 starting:scale-[0.97]';

export const Popover = PopoverPrimitive.Root;
/** Neo bảng vào một phần tử khác nút mở, như ô nhập. */
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverClose = PopoverPrimitive.Close;

export function PopoverContent({
  className,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align="start"
        sideOffset={8}
        collisionPadding={16}
        className={cn(
          PANEL,
          'max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain origin-(--radix-popover-content-transform-origin) p-4',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
