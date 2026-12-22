import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { TabNav } from '@/components/common/tab-nav';
import { LeadList } from '@/features/leads/components/lead-list';
import { leadsOptions } from '@/features/leads/queries';
import { SellerRequestList } from '@/features/seller-requests/components/seller-request-list';
import { sellerRequestsOptions } from '@/features/seller-requests/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/inbox'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('inbox.title'), robots: { index: false, follow: false } };
}

/** Chỉ tải danh sách đang mở, vì mỗi lần đọc thông tin khách đều ghi nhật ký. */
export default async function InboxPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/inbox'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const isSellers = (await searchParams).tab === 'sellers';
  const queryClient = getQueryClient();
  const api = await sessionApi();
  if (isSellers) await queryClient.prefetchInfiniteQuery(sellerRequestsOptions(api));
  else await queryClient.prefetchInfiniteQuery(leadsOptions(api));
  const path = localePath(locale, routes.inbox);
  return (
    <>
      <PageHeading title={t('inbox.title')} />
      <TabNav
        label={t('inbox.title')}
        tabs={[
          { href: path, label: t('inbox.buyers'), isCurrent: !isSellers },
          { href: `${path}?tab=sellers`, label: t('inbox.sellers'), isCurrent: isSellers },
        ]}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        {isSellers ? <SellerRequestList /> : <LeadList />}
      </HydrationBoundary>
    </>
  );
}
