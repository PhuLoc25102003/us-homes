import { LEAD_STATUSES, leadStatusSchema, type LeadStatus } from '@homes/shared';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { LinkFilter } from '@/components/common/link-filter';
import { PageHeading } from '@/components/common/page-heading';
import { TabNav } from '@/components/common/tab-nav';
import { meOptions } from '@/features/auth/queries';
import { InboxAgentFilter } from '@/features/leads/components/inbox-agent-filter';
import { LeadList, TourList } from '@/features/leads/components/lead-list';
import { NewCount } from '@/features/leads/components/new-count';
import { inboxCountsOptions, leadsOptions, toursOptions } from '@/features/leads/queries';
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

const TABS = ['buyers', 'tours', 'sellers'] as const;
type Tab = (typeof TABS)[number];
/** Buổi hẹn là khách mua đã đếm ở mục đầu, nên không có số riêng. */
const COUNT_OF = { buyers: 'leads', tours: null, sellers: 'sellerRequests' } as const;

/** Chỉ tải danh sách đang mở, vì mỗi lần đọc thông tin khách đều ghi nhật ký. */
export default async function InboxPage({
  params,
  searchParams,
}: PageProps<'/[locale]/account/inbox'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const query = await searchParams;
  const current = TABS.find((tab) => tab === query.tab) ?? 'buyers';
  const status = leadStatusSchema.safeParse(query.status).data;
  const agentId = typeof query.agent === 'string' && query.agent ? query.agent : undefined;
  const due = query.due === 'today' ? ('today' as const) : undefined;
  const filter = due ? { due, agentId } : { status, agentId };
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canAssign = user?.role === 'BROKER_ADMIN';
  await Promise.all([
    ...(canAssign ? [queryClient.prefetchQuery(assigneesOptions(api))] : []),
    queryClient.prefetchQuery(inboxCountsOptions(api)),
    current === 'buyers' && queryClient.prefetchInfiniteQuery(leadsOptions(filter, api)),
    current === 'tours' && queryClient.prefetchInfiniteQuery(toursOptions(agentId, api)),
    current === 'sellers' && queryClient.prefetchInfiniteQuery(sellerRequestsOptions(filter, api)),
  ]);
  const hrefOf = (tab: Tab, value?: LeadStatus | 'due') => {
    const search = new URLSearchParams({
      ...(tab !== 'buyers' && { tab }),
      ...(value === 'due' ? { due: 'today' } : value && { status: value }),
      ...(agentId && { agent: agentId }),
    }).toString();
    return localePath(locale, routes.inbox) + (search && `?${search}`);
  };
  const agentFilter = canAssign ? <InboxAgentFilter /> : null;
  const filters = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <LinkFilter
        label={t('inbox.filter')}
        options={[
          ...[undefined, ...LEAD_STATUSES].map((value) => ({
            href: hrefOf(current, value),
            label: value ? t(`inbox.status.${value}`) : t('inbox.all'),
            isCurrent: !due && value === status,
          })),
          {
            href: hrefOf(current, 'due'),
            label: t('inbox.due'),
            isCurrent: due !== undefined,
            badge: <NewCount of={current === 'sellers' ? 'dueSellerRequests' : 'dueLeads'} />,
          },
        ]}
      />
      {agentFilter}
    </div>
  );
  return (
    <>
      <PageHeading title={t('inbox.title')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <TabNav
          label={t('inbox.title')}
          tabs={TABS.map((tab) => {
            const count = COUNT_OF[tab];
            return {
              href: hrefOf(tab),
              label: t(`inbox.${tab}`),
              isCurrent: tab === current,
              badge: count && <NewCount of={count} />,
            };
          })}
        />
        {current === 'buyers' ? (
          <LeadList filter={filter} canAssign={canAssign}>
            {filters}
          </LeadList>
        ) : null}
        {current === 'tours' ? (
          <>
            {agentFilter}
            <TourList agentId={agentId} canAssign={canAssign} />
          </>
        ) : null}
        {current === 'sellers' ? (
          <SellerRequestList
            filter={filter}
            viewer={{ id: user?.id ?? '', name: user?.displayName ?? '', canAssign }}
          >
            {filters}
          </SellerRequestList>
        ) : null}
      </HydrationBoundary>
    </>
  );
}
