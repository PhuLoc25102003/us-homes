'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accountKey } from './api/account-key';

/**
 * Chữ đang viết dở của một cuộc trò chuyện: mở tin khác rồi quay lại thì vẫn còn. Nằm dưới `accountKey`
 * nên mất khi đăng xuất, và không bao giờ ghi xuống ổ đĩa.
 */
export function useDraft(threadId: string) {
  const queryClient = useQueryClient();
  const queryKey = [...accountKey, 'draft', threadId];
  const { data: text } = useQuery({
    queryKey,
    queryFn: () => '',
    initialData: '',
    enabled: false,
    gcTime: Infinity,
  });
  return [text, (next: string) => void queryClient.setQueryData(queryKey, next)] as const;
}
