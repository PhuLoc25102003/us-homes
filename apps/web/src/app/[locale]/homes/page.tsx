import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { listingsInfiniteOptions } from '@/features/listings/queries';
import { SearchResults } from '@/features/listings/components/search-results';
import { searchParsers, toFilters } from '@/features/listings/search-params';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { alternatesFor } from '@/lib/seo';

const searchParamsCache = createSearchParamsCache(searchParsers);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  // Mọi biến thể bộ lọc đều trỏ canonical về /homes và không đánh chỉ mục, tránh trùng nội dung.
  return {
    title: t('search.title'),
    alternates: alternatesFor(locale, '/homes'),
    robots: { index: false, follow: true },
  };
}

export default async function HomesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const filters = toFilters(await searchParamsCache.parse(searchParams));

  // Nạp sẵn trang đầu ở server: HTML đã có danh sách, client hydrate không gọi lại API.
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery(
    listingsInfiniteOptions(filters, publicApi({ revalidate: 60, tags: ['listings'] })),
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t('search.title')}</h1>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SearchResults />
      </HydrationBoundary>
    </div>
  );
}
