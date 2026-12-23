import { BackLink } from '@/components/common/back-link';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { PageHeading } from '@/components/common/page-heading';
import type { Metadata } from 'next';
import { NewListing } from '@/features/listings/components/new-listing';
import { canUploadPhotosOptions } from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query-client';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/homes/new'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('manage.addTitle'), robots: { index: false, follow: false } };
}

export default async function NewHomePage({ params }: PageProps<'/[locale]/account/homes/new'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(canUploadPhotosOptions(await sessionApi()));
  return (
    <>
      <PageHeading
        title={t('manage.addTitle')}
        back={<BackLink href={localePath(locale, routes.manageHomes)} label={t('manage.back')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <NewListing />
      </HydrationBoundary>
    </>
  );
}
