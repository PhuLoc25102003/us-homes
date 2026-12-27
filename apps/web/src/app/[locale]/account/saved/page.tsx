import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { SavedHomes } from '@/features/listings/components/saved-homes';
import { SavedSearches } from '@/features/listings/components/saved-searches';
import {
  priceEmailOptions,
  savedHomesOptions,
  savedSearchesOptions,
} from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
import { isFeatureOn } from '@/lib/feature-flags';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/saved'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('saved.title'), robots: { index: false, follow: false } };
}

/** Phiên hết hạn thì trình duyệt tự gia hạn; không được mới chuyển sang /login (`AccountError`). */
export default async function SavedPage({ params }: PageProps<'/[locale]/account/saved'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const [canCompare] = await Promise.all([
    isFeatureOn('compareHomes'),
    queryClient.prefetchQuery(savedHomesOptions(api)),
    queryClient.prefetchQuery(savedSearchesOptions(api)),
    queryClient.prefetchQuery(priceEmailOptions(api)),
  ]);
  return (
    <>
      <PageHeading title={t('saved.title')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SavedHomes canCompare={canCompare} />
        <section aria-labelledby="saved-searches" className="mt-6 flex flex-col gap-2">
          <h2 id="saved-searches" className="font-display text-h1 font-light at-work:text-h2">
            {t('searches.title')}
          </h2>
          <SavedSearches />
        </section>
      </HydrationBoundary>
    </>
  );
}
