import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { Suspense } from 'react';
import { listingsInfiniteOptions, listingsInMapOptions } from '@/features/listings/queries';
import { ListingGridSkeleton } from '@/features/listings/components/listing-grid';
import { SearchResults } from '@/features/listings/components/search-results';
import { searchParsers, toFilters } from '@/features/listings/search-params';
import { publicApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';
import { alternatesFor } from '@/lib/seo';

const searchParamsCache = createSearchParamsCache(searchParsers);

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/homes'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  // Mọi biến thể bộ lọc đều trỏ canonical về /homes và không đánh chỉ mục, tránh trùng nội dung.
  return {
    title: t('search.title'),
    alternates: alternatesFor(locale, routes.homes),
    robots: { index: false, follow: true },
  };
}

type SearchParams = PageProps<'/[locale]/homes'>['searchParams'];

/** Nạp sẵn trang đầu ở server: HTML đã có danh sách, client hydrate không gọi lại API. */
async function Results({ searchParams }: { searchParams: SearchParams }) {
  const state = await searchParamsCache.parse(searchParams);
  const filters = toFilters(state);
  const api = publicApi({ revalidate: 60, tags: ['listings'] });
  const queryClient = getQueryClient();
  if (state.bbox) await queryClient.prefetchQuery(listingsInMapOptions(filters, state.bbox, api));
  else await queryClient.prefetchInfiniteQuery(listingsInfiniteOptions(filters, api));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SearchResults />
    </HydrationBoundary>
  );
}

/**
 * Tiêu đề và khung chờ hiện ngay, danh sách tới sau. Dùng `Suspense` thay cho `loading.tsx`, vì
 * `loading.tsx` ở đây bọc luôn trang chi tiết và làm nhà không tồn tại trả 200 thay vì 404.
 */
export default async function HomesPage({ params, searchParams }: PageProps<'/[locale]/homes'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-city font-light text-balance">{t('search.title')}</h1>
      <Suspense fallback={<ListingGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
