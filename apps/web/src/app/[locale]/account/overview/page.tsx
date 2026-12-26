import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { PageHeading } from '@/components/common/page-heading';
import { isManager, isSiteSupport, meOptions } from '@/features/auth/queries';
import { OverviewPanel } from '@/features/leads/components/overview';
import {
  inboxCountsOptions,
  overviewOptions,
  threadsOptions,
  toursOptions,
} from '@/features/leads/queries';
import { PopularHomes } from '@/features/listings/components/popular-homes';
import { managedListingsOptions } from '@/features/listings/queries';
import { popularHomesFilter } from '@/features/listings/search-params';
import { SiteOverviewPanel } from '@/features/users/components/site-overview';
import { siteOverviewOptions } from '@/features/users/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/overview'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('overview.title'), robots: { index: false, follow: false } };
}

export default async function OverviewPage({ params }: PageProps<'/[locale]/account/overview'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  if (user && isSiteSupport(user)) {
    await queryClient.prefetchQuery(siteOverviewOptions(api));
    return (
      <>
        <PageHeading title={t('overview.title')} />
        <HydrationBoundary state={dehydrate(queryClient)}>
          <SiteOverviewPanel />
        </HydrationBoundary>
      </>
    );
  }
  // Quản lý xem nhà của cả công ty, agent chỉ xem nhà mình đứng tên.
  const agentId = user && !isManager(user) ? user.id : undefined;
  await Promise.all([
    queryClient.prefetchQuery(overviewOptions(api)),
    queryClient.prefetchQuery(inboxCountsOptions(api)),
    queryClient.prefetchQuery(managedListingsOptions(popularHomesFilter(agentId), api)),
    // Quản lý xem số của từng người, không cần tên khách.
    ...(agentId
      ? [
          queryClient.prefetchInfiniteQuery(threadsOptions({ status: 'new' }, api)),
          queryClient.prefetchInfiniteQuery(toursOptions(undefined, api)),
        ]
      : []),
  ]);
  return (
    <>
      <PageHeading title={t('overview.title')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <OverviewPanel homes={<PopularHomes agentId={agentId} />} />
      </HydrationBoundary>
    </>
  );
}
