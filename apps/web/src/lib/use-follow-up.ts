'use client';

import type { FollowUp } from '@homes/shared';
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryKey,
} from '@tanstack/react-query';
import { inboxCountsKey } from './api/account-key';

type Pages = InfiniteData<{ data: { id: string }[] }>;

/**
 * Đổi trạng thái, ghi chú hay người phụ trách (`Change`) của một tin, dùng cho cả hai danh sách. Thấy kết quả ngay, lỗi thì trả
 * lại như cũ. Tin vẫn nằm yên trong danh sách đang lọc, để người dùng còn ghi chú tiếp.
 */
export function useFollowUp<Change extends object = Partial<FollowUp>>(
  id: string,
  listsKey: QueryKey,
  send: (next: Change) => Promise<void>,
) {
  const queryClient = useQueryClient();
  const write = (change: Change) =>
    queryClient.setQueriesData<Pages>({ queryKey: listsKey }, (current) =>
      current
        ? {
            ...current,
            pages: current.pages.map((page) => ({
              ...page,
              data: page.data.map((item) => (item.id === id ? { ...item, ...change } : item)),
            })),
          }
        : current,
    );
  return useMutation({
    mutationFn: ({ next }: { next: Change; previous: Change }) => send(next),
    onMutate: async ({ next }) => {
      await queryClient.cancelQueries({ queryKey: listsKey });
      write(next);
    },
    onError: (_error, { previous }) => write(previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: inboxCountsKey }),
  });
}
