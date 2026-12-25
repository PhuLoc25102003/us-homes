import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { ActivityList } from '@/features/activity/components/activity-list';
import { activityOptions } from '@/features/activity/queries';
import { meOptions } from '@/features/auth/queries';
import { activityParsers, toActivityFilter } from '@/features/activity/search-params';
import { brokeragesOptions } from '@/features/users/queries';
import { assigneesOptions } from '@/lib/api/assignees';

const searchParamsCache = createSearchParamsCache(activityParsers);

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/activity'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('activity.title'), robots: { index: false, follow: false } };
}

export default async function ActivityPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/activity'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const state = await searchParamsCache.parse(searchParams);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const [user] = await Promise.all([
    queryClient.fetchQuery(meOptions(api)).catch(() => null),
    queryClient.prefetchQuery(activityOptions(toActivityFilter(state), api)),
  ]);
  const toChoice = ({ id, name }: { id: string; name: string }) => ({ value: id, label: name });
  // Không tải được thì chỉ thiếu ô lọc này.
  const people =
    user?.role === 'BROKER_ADMIN'
      ? await queryClient.fetchQuery(assigneesOptions(api)).catch(() => [])
      : [];
  const companies =
    user?.role === 'ADMIN'
      ? await queryClient.fetchQuery(brokeragesOptions(api)).catch(() => [])
      : [];
  return (
    <>
      <PageHeading
        title={t('activity.title')}
        intro={t(user?.role === 'ADMIN' ? 'activity.introAll' : 'activity.intro')}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ActivityList people={people.map(toChoice)} companies={companies.map(toChoice)} />
      </HydrationBoundary>
    </>
  );
}
