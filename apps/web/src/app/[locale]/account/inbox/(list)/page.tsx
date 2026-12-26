import { leadStatusSchema } from '@homes/shared';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { PageHeading } from '@/components/common/page-heading';
import { TabNav } from '@/components/common/tab-nav';
import { meOptions } from '@/features/auth/queries';
import { InboxFilters } from '@/features/leads/components/inbox-filters';
import { InboxActions, LeadList } from '@/features/leads/components/lead-list';
import { NewCount } from '@/features/leads/components/new-count';
import { NewMail } from '@/features/leads/components/new-mail';
import {
  inboxCountsOptions,
  leadKeys,
  threadOptions,
  threadsOptions,
  turnsOptions,
} from '@/features/leads/queries';
import { SellerRequestList } from '@/features/seller-requests/components/seller-request-list';
import { sellerRequestKeys, sellerRequestsOptions } from '@/features/seller-requests/queries';
import { assigneesOptions } from '@/lib/api/assignees';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';
import { isSideHiddenValue, SIDE_COOKIE } from '@/lib/side-panel';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/inbox'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('inbox.title'), robots: { index: false, follow: false } };
}

const TABS = ['buyers', 'sellers'] as const;
type Tab = (typeof TABS)[number];
const COUNT_OF = { buyers: 'unreadLeads', sellers: 'unreadSellerRequests' } as const;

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
  // Link cũ trong mail: buổi hẹn đã chuyển sang lịch.
  if (query.tab === 'tours') redirect(localePath(locale, routes.calendarVisits(agentId)));
  const due = query.due === 'today' ? ('today' as const) : undefined;
  const filter = due ? { due, agentId } : { status, agentId };
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canAssign = user?.role === 'BROKER_ADMIN';
  const isInfoHidden = isSideHiddenValue((await cookies()).get(SIDE_COOKIE)?.value);
  const viewer = { id: user?.id ?? '', name: user?.displayName ?? '', canAssign };
  const messageId = typeof query.message === 'string' && query.message ? query.message : null;
  /** Danh sách, và lời trong cuộc sẽ hiện ngay: cuộc trên URL, hoặc cuộc đầu tiên. */
  const prefetchBuyers = async () => {
    const list = await queryClient
      .fetchInfiniteQuery(threadsOptions(filter, api))
      .catch(() => null);
    const threads = list?.pages[0]?.data ?? [];
    const opened = messageId
      ? (threads.find(
          ({ id, leads }) => id === messageId || leads.some((lead) => lead.id === messageId),
        ) ?? (await queryClient.fetchQuery(threadOptions(messageId, api)).catch(() => null)))
      : threads[0];
    if (opened) await queryClient.prefetchInfiniteQuery(turnsOptions(opened.id, api));
  };
  await Promise.all([
    ...(canAssign ? [queryClient.prefetchQuery(assigneesOptions(api))] : []),
    queryClient.prefetchQuery(inboxCountsOptions(api)),
    current === 'buyers' && prefetchBuyers(),
    current === 'sellers' && queryClient.prefetchInfiniteQuery(sellerRequestsOptions(filter, api)),
  ]);
  const hrefOf = (tab: Tab) => {
    const search = new URLSearchParams({
      ...(tab !== 'buyers' && { tab }),
      ...(agentId && { agent: agentId }),
    }).toString();
    return localePath(locale, routes.inbox) + (search && `?${search}`);
  };
  const filters = (
    <>
      <InboxFilters
        dueOf={current === 'sellers' ? 'dueSellerRequests' : 'dueLeads'}
        canAssign={canAssign}
      />
      <NewMail
        key={current}
        of={COUNT_OF[current]}
        listsKey={current === 'buyers' ? leadKeys.lists : sellerRequestKeys.lists}
      />
    </>
  );
  return (
    <>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PageHeading title={t('inbox.title')}>
          <TabNav
            label={t('inbox.title')}
            tabs={TABS.map((tab) => ({
              href: hrefOf(tab),
              label: t(`inbox.${tab}`),
              isCurrent: tab === current,
              badge: <NewCount of={COUNT_OF[tab]} />,
            }))}
          />
          {/* Thêm khách được ở cả hai tab; file tải về chỉ có người mua. */}
          <InboxActions canDownload={canAssign && current === 'buyers'} />
        </PageHeading>
        {current === 'buyers' ? (
          <LeadList filter={filter} viewer={viewer} isInfoHidden={isInfoHidden}>
            {filters}
          </LeadList>
        ) : null}
        {current === 'sellers' ? (
          <SellerRequestList filter={filter} viewer={viewer} isInfoHidden={isInfoHidden}>
            {filters}
          </SellerRequestList>
        ) : null}
      </HydrationBoundary>
    </>
  );
}
