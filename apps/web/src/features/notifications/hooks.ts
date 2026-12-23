'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { notificationsOptions } from './queries';

const REFRESH_MS = 2 * 60_000;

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
