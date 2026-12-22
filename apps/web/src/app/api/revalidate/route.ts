import { timingSafeEqual } from 'node:crypto';
import { revalidateSchema } from '@homes/shared';
import { revalidateTag } from 'next/cache';
import { env } from '@/env';

function isAuthorized(header: string | null): boolean {
  if (!env.REVALIDATE_SECRET || !header) return false;
  const [given, expected] = [Buffer.from(header), Buffer.from(`Bearer ${env.REVALIDATE_SECRET}`)];
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** API gọi khi dữ liệu công khai đổi, để trang tĩnh dựng lại ngay ở lượt xem kế tiếp. */
export async function POST(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response(null, { status: 401 });
  }
  const input = revalidateSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  for (const tag of input.data.tags) revalidateTag(tag, { expire: 0 });
  return new Response(null, { status: 204 });
}
