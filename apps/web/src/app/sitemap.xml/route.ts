import { connection } from 'next/server';
import { fetchSitemapHomes } from '@/features/listings/queries';
import { env } from '@/env';
import { publicApi } from '@/lib/api/server';
import { buildSitemapIndex, xmlResponse } from '@/lib/sitemap';

/** Mục lục: `pages.xml` cho trang chung và khu vực, `homes-<n>.xml` cho từng lô nhà. */
export async function GET() {
  // Tạo khi có request, để build không cần API đang chạy. Dữ liệu vẫn cache 1 giờ ở `publicApi`.
  await connection();
  const { meta } = await fetchSitemapHomes(0, publicApi({ revalidate: 3600, tags: ['listings'] }));
  const files = ['pages', ...Array.from({ length: meta.pages }, (_, page) => `homes-${page}`)];
  return xmlResponse(
    buildSitemapIndex(
      files.map((file) => new URL(`/sitemaps/${file}.xml`, env.SITE_URL).toString()),
    ),
  );
}
