import { BackLink } from '@/components/common/back-link';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { managedParsers, serializeManaged } from '@/features/listings/search-params';
import { ListingActivity } from '@/features/activity/components/activity-list';
import { listingActivityOptions } from '@/features/activity/queries';
import { EditListing } from '@/features/listings/components/edit-listing';
import { managedListingOptions, photosOptions } from '@/features/listings/queries';
import { meOptions } from '@/features/auth/queries';
import { assigneesOptions } from '@/lib/api/assignees';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/homes/[id]'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('manage.editTitle'), robots: { index: false, follow: false } };
}

const listStateCache = createSearchParamsCache(managedParsers);

export default async function EditHomePage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/homes/[id]'>) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { t } = await getT(locale);
  const listState = await listStateCache.parse(searchParams);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canAssign = user?.role === 'BROKER_ADMIN' || user?.role === 'ADMIN';
  await Promise.all([
    ...(canAssign ? [queryClient.prefetchQuery(assigneesOptions(api))] : []),
    queryClient.prefetchQuery(managedListingOptions(id, api)),
    queryClient.prefetchQuery(photosOptions(id, api)),
    queryClient.prefetchInfiniteQuery(listingActivityOptions(id, api)),
  ]);
  return (
    <>
      <PageHeading
        title={t('manage.editTitle')}
        back={
          <BackLink
            href={serializeManaged(localePath(locale, routes.manageHomes), listState)}
            label={t('manage.back')}
          />
        }
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <EditListing id={id} canAssign={canAssign} />
        <section aria-labelledby="history-title" className="flex flex-col gap-4">
          <h2 id="history-title" className="font-display text-h1 font-light text-balance">
            {t('activity.ofHome')}
          </h2>
          <ListingActivity id={id} />
        </section>
      </HydrationBoundary>
    </>
  );
}
