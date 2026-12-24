import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { ManagedListings } from '@/features/listings/components/managed-listings';
import { managedListingsOptions } from '@/features/listings/queries';
import { managedParsers, toManagedFilter } from '@/features/listings/search-params';
import { meOptions } from '@/features/auth/queries';
import { assigneesOptions } from '@/lib/api/assignees';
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
  const state = await searchParamsCache.parse(searchParams);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canAssign = user?.role === 'BROKER_ADMIN' || user?.role === 'ADMIN';
  await Promise.all([
    ...(canAssign ? [queryClient.prefetchQuery(assigneesOptions(api))] : []),
    queryClient.prefetchQuery(
      managedListingsOptions(toManagedFilter(state, canAssign ? undefined : user?.id), api),
    ),
  ]);
  return (
    <>
      <PageHeading title={t('manage.title')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ManagedListings viewer={{ id: user?.id ?? '', canAssign }} />
      </HydrationBoundary>
    </>
  );
}
