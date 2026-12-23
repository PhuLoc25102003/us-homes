import { LEAD_STATUSES, leadStatusSchema, type LeadStatus } from '@homes/shared';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { LinkFilter } from '@/components/common/link-filter';
import { PageHeading } from '@/components/common/page-heading';
import { TabNav } from '@/components/common/tab-nav';
import { meOptions } from '@/features/auth/queries';
import { InboxAgentFilter } from '@/features/leads/components/inbox-agent-filter';
import { LeadList } from '@/features/leads/components/lead-list';
import { NewCount } from '@/features/leads/components/new-count';
import { inboxCountsOptions, leadsOptions } from '@/features/leads/queries';
import { SellerRequestList } from '@/features/seller-requests/components/seller-request-list';
import { sellerRequestsOptions } from '@/features/seller-requests/queries';
import { assigneesOptions } from '@/lib/api/assignees';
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

const TABS = ['buyers', 'sellers'] as const;

/** Chỉ tải danh sách đang mở, vì mỗi lần đọc thông tin khách đều ghi nhật ký. */
export default async function InboxPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/inbox'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const query = await searchParams;
  const isSellers = query.tab === 'sellers';
  const status = leadStatusSchema.safeParse(query.status).data;
  const agentId = typeof query.agent === 'string' && query.agent ? query.agent : undefined;
  const filter = { status, agentId };
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canAssign = user?.role === 'BROKER_ADMIN';
  await Promise.all([
    ...(canAssign ? [queryClient.prefetchQuery(assigneesOptions(api))] : []),
    queryClient.prefetchQuery(inboxCountsOptions(api)),
    isSellers
      ? queryClient.prefetchInfiniteQuery(sellerRequestsOptions(filter, api))
      : queryClient.prefetchInfiniteQuery(leadsOptions(filter, api)),
  ]);
  const current = isSellers ? 'sellers' : 'buyers';
  const hrefOf = (tab: (typeof TABS)[number], value?: LeadStatus) => {
    const search = new URLSearchParams({
      ...(tab === 'sellers' && { tab }),
      ...(value && { status: value }),
      ...(agentId && { agent: agentId }),
    }).toString();
    return localePath(locale, routes.inbox) + (search && `?${search}`);
  };
  return (
    <>
      <PageHeading title={t('inbox.title')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <div className="flex flex-col gap-4">
          <TabNav
            label={t('inbox.title')}
            tabs={TABS.map((tab) => ({
              href: hrefOf(tab),
              label: t(`inbox.${tab}`),
              isCurrent: tab === current,
              badge: <NewCount of={tab === 'sellers' ? 'sellerRequests' : 'leads'} />,
            }))}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <LinkFilter
              label={t('inbox.filter')}
              options={[undefined, ...LEAD_STATUSES].map((value) => ({
                href: hrefOf(current, value),
                label: value ? t(`inbox.status.${value}`) : t('inbox.all'),
                isCurrent: value === status,
              }))}
            />
            {canAssign ? <InboxAgentFilter /> : null}
          </div>
        </div>
        {isSellers ? (
          <SellerRequestList
            filter={filter}
            viewer={{ id: user?.id ?? '', name: user?.displayName ?? '', canAssign }}
          />
        ) : (
          <LeadList filter={filter} canAssign={canAssign} />
        )}
      </HydrationBoundary>
    </>
  );
}
