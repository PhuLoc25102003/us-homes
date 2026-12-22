import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { SavedHomes } from '@/features/listings/components/saved-homes';
import { SavedSearches } from '@/features/listings/components/saved-searches';
import { savedHomesOptions, savedSearchesOptions } from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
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
  await Promise.all([
    queryClient.prefetchQuery(savedHomesOptions(api)),
    queryClient.prefetchQuery(savedSearchesOptions(api)),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t('saved.title')}</h1>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SavedHomes />
        <section aria-labelledby="saved-searches" className="mt-6 flex flex-col gap-2">
          <h2 id="saved-searches" className="text-h2 font-semibold">
            {t('searches.title')}
          </h2>
          <SavedSearches />
        </section>
      </HydrationBoundary>
    </div>
  );
}
