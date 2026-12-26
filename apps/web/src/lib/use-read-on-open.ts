'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { useEffect } from 'react';

/**
 * Đánh dấu đã đọc khi người dùng thật sự mở cuộc này và đang nhìn trang. Màn rộng tự hiện cuộc đầu tiên mà
 * chưa ai bấm thì chưa tính. `mark` phải là hàm không đổi giữa các lần vẽ, như `mutate`.
 */
export function useReadOnOpen(ids: string[], isUnread: boolean, mark: () => void) {
  const [openId] = useQueryState('message', parseAsString);
  const isWaiting = isUnread && openId !== null && ids.includes(openId);
  useEffect(() => {
    if (!isWaiting) return;
    let isDone = false;
    const tell = () => {
      if (isDone || document.visibilityState !== 'visible') return;
      isDone = true;
      mark();
    };
    tell();
    document.addEventListener('visibilitychange', tell);
    return () => document.removeEventListener('visibilitychange', tell);
  }, [isWaiting, mark]);
}
