'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { notificationKeys, notificationsOptions } from './queries';

const REFRESH_MS = 60_000;

/** Tự hỏi lại khi tab đang mở. Tab nằm ở nền thì thôi, quay lại mới hỏi. */
export function useNotifications() {
  return useQuery({
    ...notificationsOptions(browserApi),
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}

/** Lỗi thì lần mở sau báo lại, không cần làm phiền người dùng. */
export function useMarkSeen() {
  return useMutation({
    mutationFn: async (upTo: string) => {
      const { error, response } = await browserApi.PUT('/api/v1/notifications/seen', {
        body: { upTo },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
  });
}

/** Đánh dấu đã đọc ngay trên màn hình. Lỗi thì đọc lại từ server, dòng đó về chưa đọc. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (keys: string[]) => {
      const { error, response } = await browserApi.PUT('/api/v1/notifications/read', {
        body: { keys },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onMutate: async (keys) => {
      const { queryKey } = notificationsOptions(browserApi);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, (items) =>
        items?.map((item) => (keys.includes(item.key) ? { ...item, isRead: true } : item)),
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
