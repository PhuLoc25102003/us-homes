'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { accountKey } from './api/account-key';

/**
 * Chữ đang viết dở của một cuộc trò chuyện: mở tin khác rồi quay lại thì vẫn còn. Nằm dưới `accountKey`
 * nên mất khi đăng xuất, và không bao giờ ghi xuống ổ đĩa.
 */
export function useDraft(threadId: string) {
  const queryClient = useQueryClient();
  const queryKey = [...accountKey, 'draft', threadId];
  const { data: kept } = useQuery({
    queryKey,
    queryFn: () => '',
    initialData: '',
    enabled: false,
    gcTime: Infinity,
  });
  // Bộ nhớ của TanStack Query báo chậm một nhịp: ô nhập chỉ dựa vào nó thì gõ nhanh sẽ rớt chữ.
  const [typed, setTyped] = useState({ threadId, text: kept });
  const setText = (text: string) => {
    setTyped({ threadId, text });
    queryClient.setQueryData(queryKey, text);
  };
  return [typed.threadId === threadId ? typed.text : kept, setText] as const;
}
