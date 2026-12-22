'use client';

import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Ô gõ kèm danh sách gợi ý, chọn được bằng phím mũi tên và Enter. */
export const Command = CommandPrimitive;

export function CommandInput(props: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="flex items-center gap-2 border-b border-border px-4 outline-offset-0 outline-focus focus-within:rounded-t-lg focus-within:outline-3">
      <Search aria-hidden className="size-5 shrink-0 text-text-muted" />
      <CommandPrimitive.Input
        className="min-h-12 w-full bg-surface text-body outline-none! placeholder:text-text-muted"
        {...props}
      />
    </div>
  );
}

export function CommandList(props: ComponentProps<typeof CommandPrimitive.List>) {
  return <CommandPrimitive.List className="max-h-80 overflow-y-auto p-2" {...props} />;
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
