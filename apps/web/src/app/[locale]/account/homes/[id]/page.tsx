import { BackToHomes } from '../_components/back-to-homes';
import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { EditListing } from '@/features/listings/components/edit-listing';
import { managedListingOptions, photosOptions } from '@/features/listings/queries';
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

export default async function EditHomePage({ params }: PageProps<'/[locale]/account/homes/[id]'>) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  await Promise.all([
    queryClient.prefetchQuery(managedListingOptions(id, api)),
    queryClient.prefetchQuery(photosOptions(id, api)),
  ]);
  return (
    <>
      <PageHeading title={t('manage.editTitle')} back={<BackToHomes locale={locale} t={t} />} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <EditListing id={id} />
      </HydrationBoundary>
    </>
  );
}
