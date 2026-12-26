import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { PageHeading } from '@/components/common/page-heading';
import { TabNav } from '@/components/common/tab-nav';
import { meOptions } from '@/features/auth/queries';
import { Calendar } from '@/features/calendar/components/calendar';
import { InboxAgentFilter } from '@/features/leads/components/inbox-filters';
import { TourList } from '@/features/leads/components/lead-list';
import { toursOptions } from '@/features/leads/queries';
import { assigneesOptions } from '@/lib/api/assignees';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';
import { isSideHiddenValue, SIDE_COOKIE } from '@/lib/side-panel';

type Props = PageProps<'/[locale]/account/calendar'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return { title: t('calendar.title'), robots: { index: false, follow: false } };
}

export default async function CalendarPage({ params, searchParams }: Props) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const query = await searchParams;
  const isVisits = query.view === 'visits';
  const agentId = typeof query.agent === 'string' && query.agent ? query.agent : undefined;
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const canAssign = user?.role === 'BROKER_ADMIN';
  const isInfoHidden = isSideHiddenValue((await cookies()).get(SIDE_COOKIE)?.value);
  await Promise.all([
    canAssign && queryClient.prefetchQuery(assigneesOptions(api)),
    isVisits && queryClient.prefetchInfiniteQuery(toursOptions(agentId, api)),
  ]);
  return (
    <>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PageHeading title={t('calendar.title')}>
          <TabNav
            label={t('calendar.title')}
            tabs={[
              {
                href: localePath(locale, routes.calendar(agentId)),
                label: t('calendar.byDay'),
                isCurrent: !isVisits,
              },
              {
                href: localePath(locale, routes.calendarVisits(agentId)),
                label: t('calendar.visits'),
                isCurrent: isVisits,
              },
            ]}
          />
          {canAssign ? <InboxAgentFilter className="max-sm:w-full sm:w-52" /> : null}
        </PageHeading>
        {isVisits ? (
          <TourList
            agentId={agentId}
            isInfoHidden={isInfoHidden}
            viewer={{ id: user?.id ?? '', name: user?.displayName ?? '', canAssign }}
          />
        ) : (
          <Calendar agentId={agentId} isManager={canAssign} />
        )}
      </HydrationBoundary>
    </>
  );
}
