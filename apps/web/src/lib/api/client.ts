import createClient from 'openapi-fetch';
import { env } from '@/env';
import type { paths } from './schema';

const REQUEST_TIMEOUT_MS = 30_000;
const REFRESH_PATH = '/api/v1/auth/refresh';
const AUTH_PATH_PREFIX = '/api/v1/auth/';

let refreshing: Promise<boolean> | null = null;

/** Nhiều request cùng gặp 401 chỉ gọi refresh một lần. */
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${env.NEXT_PUBLIC_API_URL}${REFRESH_PATH}`, {
    method: 'POST',
    credentials: 'include',
  })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * Trình duyệt dùng cookie `httpOnly` do API đặt (access ngắn hạn và refresh), không giữ token
 * trong JS. Gặp 401 thì refresh một lần rồi gửi lại.
 */
async function browserFetch(input: Request): Promise<Response> {
  const retry = input.clone();
  const response = await fetch(input, {
    credentials: 'include',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status !== 401 || new URL(input.url).pathname.startsWith(AUTH_PATH_PREFIX)) {
    return response;
  }
  return (await refreshSession()) ? fetch(retry, { credentials: 'include' }) : response;
}

/** Client cho code chạy ở trình duyệt. */
export const browserApi = createClient<paths>({
  baseUrl: env.NEXT_PUBLIC_API_URL,
  fetch: browserFetch,
});
