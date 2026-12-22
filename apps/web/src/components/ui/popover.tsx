'use client';

import * as PopoverPrimitive from '@radix-ui/react-popover';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;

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
          'z-20 w-80 max-w-[calc(100vw-2rem)] origin-(--radix-popover-content-transform-origin) rounded-lg border border-border bg-surface p-4 text-text shadow-md transition-[scale,translate] duration-200 ease-out starting:-translate-y-1 starting:scale-[0.97]',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
