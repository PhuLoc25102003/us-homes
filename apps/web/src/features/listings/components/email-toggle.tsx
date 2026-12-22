'use client';

import { Bell, BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Nút bật, tắt một loại email. `label` chỉ cần khi chữ trên nút chưa nói rõ email về việc gì, và
 * phải bắt đầu bằng đúng chữ đó để người dùng giọng nói gọi được nút.
 */
export function EmailToggle({
  isOn,
  text,
  label,
  isPending,
  onClick,
}: {
  isOn: boolean;
  text: string;
  label?: string;
  isPending: boolean;
  onClick: () => void;
}) {
  const Icon = isOn ? BellRing : Bell;
  return (
    <Button
      variant="ghost"
      aria-pressed={isOn}
      aria-label={label}
      loading={isPending}
      onClick={onClick}
    >
      <Icon aria-hidden className="size-5" />
      {text}
    </Button>
  );
}
