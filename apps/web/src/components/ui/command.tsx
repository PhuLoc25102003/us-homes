'use client';

import { Command as CommandPrimitive } from 'cmdk';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Ô gõ kèm danh sách gợi ý, chọn được bằng phím mũi tên và Enter. */
export const Command = CommandPrimitive;

export function CommandList({ className, ...props }: ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn('max-h-80 overflow-y-auto scrollbar-gutter-stable p-2', className)}
      {...props}
    />
  );
}

export function CommandItem({ className, ...props }: ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 data-[selected=true]:bg-surface-muted',
        className,
      )}
      {...props}
    />
  );
}
