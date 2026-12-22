import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { StaffList } from '@/features/agents/components/staff-list';
import { staffOptions } from '@/features/agents/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/staff'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('staff.title'), robots: { index: false, follow: false } };
}

export default async function StaffPage({ params }: PageProps<'/[locale]/account/staff'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery(staffOptions(await sessionApi()));
  return (
    <>
      <div>
        <h1 className="text-h1 font-semibold">{t('staff.title')}</h1>
        <p className="mt-2 max-w-[65ch] text-text-muted">{t('staff.intro')}</p>
      </div>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <StaffList />
      </HydrationBoundary>
    </>
  );
}
