'use client';

import { useRouter } from 'next/navigation';
import { useTransition, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Form tìm nhà ở trang chủ. Chưa có JS thì vẫn gửi như form HTML thường; có JS thì sang trang không tải lại
 * cả web, và ô để trống không lên URL.
 */
export function HomeSearchForm({
  action,
  submit,
  children,
}: {
  /** Đường dẫn trang tìm nhà. */
  action: string;
  /** Chữ trên nút. */
  submit: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [isLeaving, startLeaving] = useTransition();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const filled = [...new FormData(event.currentTarget)].filter(
      (field): field is [string, string] => typeof field[1] === 'string' && field[1].trim() !== '',
    );
    const query = new URLSearchParams(filled).toString();
    startLeaving(() => router.push(query ? `${action}?${query}` : action));
  };
  return (
    <form
      action={action}
      role="search"
      onSubmit={onSubmit}
      onFocus={() => router.prefetch(action)}
      className="flex items-center gap-0.5 rounded-full bg-surface p-2 text-text shadow-md"
    >
      {children}
      <Button
        type="submit"
        loading={isLeaving}
        className="min-h-15 shrink-0 px-5 font-semibold lg:px-7"
      >
        {submit}
      </Button>
    </form>
  );
}
