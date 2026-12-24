'use client';

import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { PANEL } from './popover';

/**
 * Câu giải thích hiện khi rê chuột hoặc focus vào `children`. Màn cảm ứng không có, nên đừng để thứ
 * bắt buộc phải biết ở đây.
 */
export function Tooltip({
  label,
  side,
  isOff = false,
  children,
}: {
  label: string;
  /** Mặc định ở trên. */
  side?: 'left' | 'right';
  /** Tên đã hiện sẵn thì không nhắc lại. Tắt ở đây thay vì bỏ `Tooltip`, để `children` không dựng lại. */
  isOff?: boolean;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <TooltipPrimitive.Provider delayDuration={200}>
      <TooltipPrimitive.Root open={isOpen && !isOff} onOpenChange={setIsOpen}>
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
