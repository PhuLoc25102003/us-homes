import { roleSchema } from '@homes/shared';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { LinkFilter } from '@/components/common/link-filter';
import { UserList } from '@/features/users/components/user-list';
import { usersOptions } from '@/features/users/queries';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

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
  const query = await searchParams;
  const role = roleSchema.safeParse(query.role).data;
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery(usersOptions({ text: '', role }, await sessionApi()));
  return (
    <>
      <PageHeading title={t('users.title')} intro={t('users.intro')} />
      <LinkFilter
        label={t('users.filter')}
        options={[undefined, ...roleSchema.options].map((value) => ({
          href: localePath(locale, routes.users) + (value ? `?role=${value}` : ''),
          label: value ? t(`staff.roles.${value}`) : t('users.all'),
          isCurrent: value === role,
        }))}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <UserList role={role} />
      </HydrationBoundary>
    </>
  );
}
