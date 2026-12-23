'use client';

import * as SliderPrimitive from '@radix-ui/react-slider';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface Props extends ComponentProps<typeof SliderPrimitive.Root> {
  /** Mỗi nút kéo một tên và một cách đọc giá trị, theo thứ tự của `value`. */
  thumbs: { label: string; text: string }[];
}

/** Thanh kéo một hoặc nhiều nút, dùng được bằng phím mũi tên. */
export function Slider({ thumbs, className, ...props }: Props) {
  const { i18n } = useTranslation();
  return (
    <SliderPrimitive.Root
      dir={i18n.dir()}
      className={cn('relative flex h-11 touch-none items-center select-none', className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow rounded-full bg-border">
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-primary" />
      </SliderPrimitive.Track>
      {thumbs.map(({ label, text }) => (
        <SliderPrimitive.Thumb
          key={label}
          aria-label={label}
          aria-valuetext={text}
          className="relative block size-6 cursor-grab rounded-full border-2 border-primary bg-surface shadow-md transition-[scale] after:absolute after:-inset-3 hover:scale-110 active:scale-125 active:cursor-grabbing"
        />
      ))}
    </SliderPrimitive.Root>
  );
}
