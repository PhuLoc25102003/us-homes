import createClient from 'openapi-fetch';
import { env } from '@/env';
import type { paths } from './schema';

const REQUEST_TIMEOUT_MS = 30_000;
/** Ảnh 15 MB qua mạng di động yếu. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

const withSession = (timeout: number) => (request: Request) =>
  fetch(request, { credentials: 'include', signal: AbortSignal.timeout(timeout) });

/**
 * Client cho code chạy ở trình duyệt. Phiên nằm trong cookie `httpOnly` do API đặt và tự gia hạn,
 * không có token nào trong JS.
 */
export const browserApi = createClient<paths>({
  baseUrl: env.NEXT_PUBLIC_API_URL,
  fetch: withSession(REQUEST_TIMEOUT_MS),
});

/**
 * Cho thao tác đổi màn hình ngay khi bấm: rời trang lúc yêu cầu còn đang gửi thì trình duyệt vẫn gửi
 * xong. Chỉ dùng cho nội dung nhỏ, vì trình duyệt giới hạn 64 KB.
 */
export const SEND_ON_LEAVE = { keepalive: true } as const;

/** Phần còn lại của lời gọi gửi một file ảnh. */
export const photoRequest = (file: File) => ({
  // OpenAPI mô tả file nhị phân là chuỗi, nên kiểu sinh ra cũng là chuỗi.
  body: { file: file as unknown as string },
  bodySerializer: () => {
    const form = new FormData();
    form.append('file', file);
    return form;
  },
  fetch: withSession(UPLOAD_TIMEOUT_MS),
});
