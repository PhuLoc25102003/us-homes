'use client';

import type { LeadFollowUp } from '@homes/shared';
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { inboxCountsKey } from './api/account-key';

type Pages = InfiniteData<{ data: { id: string }[] }>;

/** Đổi một tin ngay trong mọi danh sách đã tải. */
export function patchItem(
  queryClient: QueryClient,
  listsKey: QueryKey,
  id: string,
  change: object,
) {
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
}

/**
 * Đổi trạng thái, ghi chú hay người phụ trách (`Change`) của một tin, dùng cho cả hai danh sách. Thấy kết quả ngay, lỗi thì trả
 * lại như cũ. Tin vẫn nằm yên trong danh sách đang lọc, để người dùng còn ghi chú tiếp.
 */
export function useFollowUp<Change extends object = Partial<LeadFollowUp>>(
  id: string,
  listsKey: QueryKey,
  send: (next: Change) => Promise<void>,
  /** Cách ghi vào danh sách. Hộp thư có tin nằm trong cuộc trò chuyện nên có cách riêng. */
  patch: typeof patchItem = patchItem,
) {
  const queryClient = useQueryClient();
  const write = (change: Change) => patch(queryClient, listsKey, id, change);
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
