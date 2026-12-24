'use client';

import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { PANEL } from './popover';

/**
 * Câu giải thích hiện khi rê chuột hoặc focus vào `children`. Màn cảm ứng không có, nên đừng để thứ
 * bắt buộc phải biết ở đây.
 */
export function Tooltip({
  label,
  side,
  children,
}: {
  label: string;
  /** Mặc định ở trên. */
  side?: 'left' | 'right';
  children: ReactNode;
}) {
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side={side}
            sideOffset={8}
            collisionPadding={16}
            className={cn(PANEL, 'z-40 max-w-60 px-3 py-2 text-small')}
          >
            {label}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}
