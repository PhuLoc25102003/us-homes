import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { AsideSplit } from '@/components/common/profile-split';
import { BrokerageForm } from '@/features/agents/components/brokerage-form';
import { StaffList } from '@/features/agents/components/staff-list';
import { StaffInvites } from '@/features/agents/components/staff-invites';
import { brokerageOptions, staffInvitesOptions, staffOptions } from '@/features/agents/queries';
import { meOptions } from '@/features/auth/queries';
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

/** Quản lý thấy cả công ty: người và thông tin công ty. Hỗ trợ của trang chỉ xem danh sách người. */
export default async function StaffPage({ params }: PageProps<'/[locale]/account/staff'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canManage = user?.role === 'BROKER_ADMIN';
  await Promise.all([
    queryClient.prefetchInfiniteQuery(staffOptions(api)),
    ...(canManage
      ? [
          queryClient.prefetchQuery(staffInvitesOptions(api)),
          queryClient.prefetchQuery(brokerageOptions(api)),
        ]
      : []),
  ]);
  return (
    <>
      <PageHeading
        title={t(canManage ? 'brokerage.title' : 'staff.title')}
        intro={t('staff.intro')}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        {canManage ? (
          <AsideSplit aside={<BrokerageForm />}>
            <StaffInvites />
            <StaffList canManage />
          </AsideSplit>
        ) : (
          <StaffList canManage={false} />
        )}
      </HydrationBoundary>
    </>
  );
}
