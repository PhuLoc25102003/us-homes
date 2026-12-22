'use client';

import type { ListingStatus as Status } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

const STYLE = {
  active: 'bg-primary-soft text-primary',
  pending: 'bg-warning-soft text-warning',
  sold: 'bg-danger-soft text-danger',
  off_market: 'bg-surface-muted text-text-muted',
} as const;

export function ListingStatus({ status, className }: { status: Status; className?: string }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn('rounded-full px-2.5 py-1 text-tiny font-medium', STYLE[status], className)}
    >
      {t(`listing.status.${status}`)}
    </span>
  );
}
