import 'server-only';
import { cookies } from 'next/headers';
import createClient from 'openapi-fetch';
import { env } from '@/env';
import type { paths } from './schema';

const baseUrl = env.API_INTERNAL_URL || env.NEXT_PUBLIC_API_URL;

interface CacheOptions {
  /** Giây giữ bản cache của Next. */
  revalidate: number;
  /** Tag để `revalidateTag` khi dữ liệu đổi. */
  tags?: string[];
}

/**
 * Client cho dữ liệu công khai ở server. Không gửi cookie, nên kết quả dùng chung và cache được
 * (ISR theo `revalidate`, `revalidateTag` khi listing đổi).
 */
export function publicApi({ revalidate, tags }: CacheOptions) {
  return createClient<paths>({
    baseUrl,
    fetch: (request) => fetch(request, { next: { revalidate, tags } }),
  });
}

/**
 * Client cho dữ liệu của người đăng nhập: chuyển cookie phiên của trình duyệt sang API. Đọc
 * cookie nên route dùng nó là động và phải nằm trong `<Suspense>` hoặc có `loading.tsx`.
 */
export async function sessionApi() {
  const cookie = (await cookies()).toString();
  return createClient<paths>({
    baseUrl,
    headers: { cookie },
    fetch: (request) => fetch(request, { cache: 'no-store' }),
  });
}
