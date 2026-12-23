import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { BrokerageList } from '@/features/users/components/brokerage-list';
import { brokerageSizesOptions } from '@/features/users/queries';
import { brokerageParsers, toBrokerageFilter } from '@/features/users/search-params';

const searchParamsCache = createSearchParamsCache(brokerageParsers);

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/brokerages'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('brokerages.title'), robots: { index: false, follow: false } };
}

/** Chỉ ADMIN: API trả 403 cho người khác, trang hiện lời báo. */
export default async function BrokeragesPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/brokerages'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const state = await searchParamsCache.parse(searchParams);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  await queryClient.prefetchQuery(brokerageSizesOptions(toBrokerageFilter(state), api));
  return (
    <>
      <PageHeading title={t('brokerages.title')} intro={t('brokerages.intro')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <BrokerageList />
      </HydrationBoundary>
    </>
  );
}
