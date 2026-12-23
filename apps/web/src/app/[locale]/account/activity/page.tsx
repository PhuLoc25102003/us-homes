import { ACTIVITY_TYPES } from '@homes/shared';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { LinkFilter } from '@/components/common/link-filter';
import { ActivityList } from '@/features/activity/components/activity-list';
import { activityOptions } from '@/features/activity/queries';
import { meOptions } from '@/features/auth/queries';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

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
  const query = await searchParams;
  const type = ACTIVITY_TYPES.find((item) => item === query.type);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const [user] = await Promise.all([
    queryClient.fetchQuery(meOptions(api)).catch(() => null),
    queryClient.prefetchInfiniteQuery(activityOptions({ type }, api)),
  ]);
  return (
    <>
      <PageHeading
        title={t('activity.title')}
        intro={t(user?.role === 'ADMIN' ? 'activity.introAll' : 'activity.intro')}
      />
      <LinkFilter
        label={t('activity.filter')}
        options={[undefined, ...ACTIVITY_TYPES].map((value) => ({
          href: localePath(locale, routes.activity) + (value ? `?type=${value}` : ''),
          label: value ? t(`activity.types.${value}`) : t('activity.all'),
          isCurrent: value === type,
        }))}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ActivityList type={type} />
      </HydrationBoundary>
    </>
  );
}
