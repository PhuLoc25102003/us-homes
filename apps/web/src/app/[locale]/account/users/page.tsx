import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { createSearchParamsCache } from 'nuqs/server';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { UserList } from '@/features/users/components/user-list';
import { brokeragesOptions, usersOptions } from '@/features/users/queries';
import { toUserFilter, userParsers } from '@/features/users/search-params';

const searchParamsCache = createSearchParamsCache(userParsers);

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/users'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('users.title'), robots: { index: false, follow: false } };
}

/** Chỉ ADMIN: API trả 403 cho người khác, trang hiện lời báo. */
export default async function UsersPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/users'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const state = await searchParamsCache.parse(searchParams);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  await Promise.all([
    queryClient.prefetchQuery(usersOptions(toUserFilter(state, ''), api)),
    queryClient.prefetchQuery(brokeragesOptions(api)),
  ]);
  return (
    <>
      <PageHeading title={t('users.title')} intro={t('users.intro')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <UserList />
      </HydrationBoundary>
    </>
  );
}
