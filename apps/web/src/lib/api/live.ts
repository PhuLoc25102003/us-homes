'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { LIVE_PATH, liveSignalSchema } from '@homes/shared';
import { env } from '@/env';
import { inboxCountsKey, mySalesKey, notificationsKey, sentMessagesKey } from './account-key';
import { browserApi } from './client';

/** Có đường trực tiếp thì chỉ hỏi lại để phòng sót, không có thì hỏi thường xuyên. */
const LIVE_REFRESH_MS = 5 * 60_000;
const REFRESH_MS = 20_000;

let isLive = false;
const listeners = new Set<() => void>();
function setLive(next: boolean) {
  isLive = next;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Bao lâu thì hỏi lại server một lần. */
export function useRefreshMs(): number {
  const live = useSyncExternalStore(
    subscribe,
    () => isLive,
    () => false,
  );
  return live ? LIVE_REFRESH_MS : REFRESH_MS;
}

type Thread = 'leadId' | 'requestId';
type ThreadListener = (id: string) => void;
const threadListeners: Record<Thread, Set<ThreadListener>> = {
  leadId: new Set(),
  requestId: new Set(),
};
/** Gọi `listener` mỗi khi một cuộc trò chuyện với người mua, hoặc với chủ nhà, vừa đổi. */
export function onThreadChanged(thread: Thread, listener: ThreadListener) {
  threadListeners[thread].add(listener);
  return () => void threadListeners[thread].delete(listener);
}

function readSignal(data: unknown) {
  try {
    return liveSignalSchema.safeParse(JSON.parse(String(data))).data;
  } catch {
    return undefined;
  }
}

/** Bản demo chuyển tiếp API qua chính web, mà đường chuyển tiếp không chở được WebSocket. */
export function liveUrl(): string {
  const origin = env.NEXT_PUBLIC_LIVE_URL || env.NEXT_PUBLIC_API_URL;
  return new URL(LIVE_PATH, origin).href.replace(/^http/, 'ws');
}

/** Những gì đổi khi có việc mới. Không có danh sách khách, vì mỗi lần tải nó là một dòng nhật ký. */
const NEWS_KEYS: QueryKey[] = [notificationsKey, inboxCountsKey, sentMessagesKey, mySalesKey];

/** Giữ một đường tới API khi đã đăng nhập; đứt thì thư viện tự nối lại, chậm dần. */
export function useLiveNews() {
  const queryClient = useQueryClient();
  useEffect(() => {
    let isDone = false;
    let close = () => {};
    const reload = () => {
      for (const queryKey of NEWS_KEYS) void queryClient.invalidateQueries({ queryKey });
    };

    void import('partysocket/ws').then(({ default: ReconnectingSocket }) => {
      if (isDone) return;
      let hasOpened = false;
      const socket = new ReconnectingSocket(liveUrl(), [], {
        minReconnectionDelay: 2_000,
        maxReconnectionDelay: 60_000,
        // Dài hơn lúc server chờ vé: không lấy được vé thì lần nối sau vẫn chậm dần.
        minUptime: 15_000,
        // Chưa có vé thì chưa được gửi gì, nên không giữ lại tin nào cho lần nối sau.
        maxEnqueuedMessages: 0,
      });
      socket.addEventListener('open', () => {
        void browserApi
          .POST('/api/v1/notifications/live-ticket')
          .then(({ data }) => {
            if (data) socket.send(data.data.ticket);
          })
          // Không gửi vé thì server tự đóng đường, rồi thư viện nối lại.
          .catch(() => undefined);
      });
      socket.addEventListener('message', ({ data }) => {
        const signal = readSignal(data);
        if (!signal) return;
        if (signal.type === 'ready') {
          setLive(true);
          // Vừa nối lại: có thể đã lỡ tín hiệu trong lúc đứt.
          if (hasOpened) reload();
          hasOpened = true;
        } else {
          reload();
          for (const thread of ['leadId', 'requestId'] as const) {
            const id = signal[thread];
            if (id) for (const tell of threadListeners[thread]) tell(id);
          }
        }
      });
      socket.addEventListener('close', () => setLive(false));
      close = () => socket.close();
    });

    return () => {
      isDone = true;
      close();
      setLive(false);
    };
  }, [queryClient]);
}
