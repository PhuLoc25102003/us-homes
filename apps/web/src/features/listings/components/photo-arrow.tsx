'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Mũi tên ở mép ảnh, giữa chiều cao. Khung chứa phải là `relative`. */
export function PhotoArrow({
  to,
  onClick,
  isEnd = false,
}: {
  to: 'previous' | 'next';
  onClick: () => void;
  /** Hết ảnh ở phía này: mờ đi nhưng vẫn giữ focus. */
  isEnd?: boolean;
}) {
  const { t } = useTranslation();
  const Icon = to === 'next' ? ChevronRight : ChevronLeft;
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={t(`photos.${to}`)}
      aria-disabled={isEnd}
      onClick={onClick}
      className={cn(
        'absolute top-1/2 z-1 -translate-y-1/2 shadow-md aria-disabled:opacity-40',
        to === 'next' ? 'end-3' : 'start-3',
      )}
    >
      <Icon aria-hidden className="size-5 rtl:rotate-180" />
    </Button>
  );
}
