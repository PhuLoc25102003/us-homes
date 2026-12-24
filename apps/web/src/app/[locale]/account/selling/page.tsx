import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { PageHeading } from '@/components/common/page-heading';
import { MySales } from '@/features/seller-requests/components/my-sales';
import { mySalesOptions } from '@/features/seller-requests/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/selling'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('mySale.title'), robots: { index: false, follow: false } };
}

export default async function MySalesPage({ params }: PageProps<'/[locale]/account/selling'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery(mySalesOptions(await sessionApi()));
  return (
    <>
      <PageHeading title={t('mySale.title')} intro={t('mySale.intro')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <MySales />
      </HydrationBoundary>
    </>
  );
}
