import createClient from 'openapi-fetch';
import { env } from '@/env';
import type { paths } from './schema';

const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Client cho code chạy ở trình duyệt. Phiên nằm trong cookie `httpOnly` do API đặt và tự gia hạn,
 * không có token nào trong JS.
 */
export const browserApi = createClient<paths>({
  baseUrl: env.NEXT_PUBLIC_API_URL,
  fetch: (request) =>
    fetch(request, { credentials: 'include', signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
});
