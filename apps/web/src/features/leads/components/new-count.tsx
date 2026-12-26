'use client';

import type { InboxCounts } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useInboxCounts } from '../hooks';

const MAX_SHOWN = 99;

interface Props {
  of: 'all' | keyof InboxCounts;
  className?: string;
}

/** Số cuộc trò chuyện chưa đọc, hoặc số người tới ngày gọi lại. Không có tin, hoặc không đọc được, thì không hiện gì. */
export function NewCount({ of, className }: Props) {
  const { t } = useTranslation();
  const { data } = useInboxCounts();
  if (!data) return null;
  const count = of === 'all' ? data.unreadLeads + data.unreadSellerRequests : data[of];
  if (count === 0) return null;
  return (
    <span
      className={cn(
        'inline-grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-tiny font-semibold text-primary-fg',
        className,
      )}
    >
      <span aria-hidden>{count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}</span>
      <span className="sr-only">
        {t(of.startsWith('due') ? 'inbox.dueCount' : 'inbox.newCount', { count })}
      </span>
    </span>
  );
}
