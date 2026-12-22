'use client';

import { CircleAlert } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

const SLOW_AFTER_MS = 3_000;

/** Trạng thái 1/4: đang tải. `children` là skeleton đúng hình nội dung. */
export function LoadingState({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-4">
      {children}
      {isSlow ? <p className="text-small text-text-muted">{t('states.slow')}</p> : null}
    </div>
  );
}

/** Trạng thái 2/4: chưa có dữ liệu. Luôn có hướng đi tiếp qua `action`. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex w-full flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6">
      <h2 className="text-h2">{title}</h2>
      {description ? <p className="max-w-[65ch] text-text-muted">{description}</p> : null}
      {action}
    </div>
  );
}

/** Trạng thái 3/4: lỗi. Nói việc không làm được và cách xử lý. */
export function ErrorState({
  title,
  description,
  onRetry,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex w-full flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6"
    >
      <h2 className="flex items-center gap-2 text-h2">
        <CircleAlert aria-hidden className="size-6 shrink-0 text-danger" />
        {title}
      </h2>
      <p className="max-w-[65ch] text-text-muted">{description}</p>
      {onRetry ? (
        <Button variant="secondary" onClick={onRetry}>
          {t('states.retry')}
        </Button>
      ) : null}
    </div>
  );
}
// Trạng thái 4/4 (thành công) là chính màn hình có dữ liệu.
