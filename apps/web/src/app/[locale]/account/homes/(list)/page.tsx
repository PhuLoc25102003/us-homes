import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { ManagedListings } from '@/features/listings/components/managed-listings';
import { managedListingsOptions } from '@/features/listings/queries';
import { managedParsers } from '@/features/listings/search-params';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

const searchParamsCache = createSearchParamsCache(managedParsers);

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/homes'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('manage.title'), robots: { index: false, follow: false } };
}

export default async function ManageHomesPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/homes'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { status } = await searchParamsCache.parse(searchParams);
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery(managedListingsOptions(status, await sessionApi()));
  return (
    <>
      <h1 className="text-h1 font-semibold">{t('manage.title')}</h1>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ManagedListings />
      </HydrationBoundary>
    </>
  );
}
