'use client';

import type { InboxCounts } from '@homes/shared';
import type { QueryKey } from '@tanstack/react-query';
import { ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useInboxCounts, useReloadLists } from '../hooks';

/**
 * Báo có tin tới trong lúc đang mở hộp thư. Không tự chen tin vào danh sách: tin đang đọc có thể bị
 * đổi chỗ và mất chữ đang gõ.
 */
export function NewMail({
  of,
  listsKey,
}: {
  of: Extract<keyof InboxCounts, 'unreadLeads' | 'unreadSellerRequests'>;
  /** Các danh sách cần tải lại khi bấm xem. */
  listsKey: QueryKey;
}) {
  const { t } = useTranslation();
  const reload = useReloadLists(listsKey);
  const count = useInboxCounts().data?.[of];
  const [last, setLast] = useState(count);
  const [hasNew, setHasNew] = useState(false);
  if (count !== last) {
    setLast(count);
    if (count !== undefined && last !== undefined && count > last) setHasNew(true);
  }
  return (
    <div role="status" className="empty:hidden">
      {hasNew ? (
        <Button
          onClick={() => {
            setHasNew(false);
            reload();
          }}
        >
          <ArrowUp aria-hidden className="size-5" />
          {t('inbox.newMail')}
        </Button>
      ) : null}
    </div>
  );
}
