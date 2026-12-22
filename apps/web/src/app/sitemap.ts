import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { publicApi } from '@/lib/api/server';
import { env } from '@/env';
import { LOCALES } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

/** Mỗi sitemap tối đa 50.000 URL: khi nhiều nhà hơn thì chuyển sang `generateSitemaps`. */
const MAX_PAGES = 20;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Tạo khi có request, để build không cần API đang chạy. Dữ liệu vẫn cache 1 giờ ở `publicApi`.
  await connection();
  const api = publicApi({ revalidate: 3600, tags: ['listings'] });
  const homes: MetadataRoute.Sitemap = [];
  let cursor: string | undefined;

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data } = await api.GET('/api/v1/listings', {
      params: { query: { status: 'active', sort: 'newest', limit: 50, cursor } },
    });
    if (!data) break;
    for (const home of data.data) {
      for (const locale of LOCALES) {
        homes.push({
          url: new URL(localePath(locale, routes.listing(home)), env.SITE_URL).toString(),
          lastModified: home.listedAt,
          alternates: {
            languages: Object.fromEntries(
              LOCALES.map((item) => [
                item,
                new URL(localePath(item, routes.listing(home)), env.SITE_URL).toString(),
              ]),
            ),
          },
        });
      }
    }
    cursor = data.meta.nextCursor ?? undefined;
    if (!cursor) break;
  }

  const statics = [routes.home, routes.sell, routes.agents].flatMap((path) =>
    LOCALES.map((locale) => ({ url: new URL(localePath(locale, path), env.SITE_URL).toString() })),
  );
  return [...statics, ...homes];
}
