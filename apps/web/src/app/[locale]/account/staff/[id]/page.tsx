import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { ProfileSplit } from '@/components/common/profile-split';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { StaffMemberFacts } from '@/features/agents/components/staff-member';
import { staffMemberOptions } from '@/features/agents/queries';
import { meOptions } from '@/features/auth/queries';
import { BackLink } from '@/components/common/back-link';
import { PersonActivity } from '@/features/activity/components/activity-list';
import { activityOptions } from '@/features/activity/queries';
import { AgentHomes } from '@/features/listings/components/managed-listings';
import { managedListingsOptions } from '@/features/listings/queries';
import { agentHomesFilter } from '@/features/listings/search-params';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/staff/[id]'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('staff.detail'), robots: { index: false, follow: false } };
}

export default async function StaffMemberPage({
  params,
}: PageProps<'/[locale]/account/staff/[id]'>) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const [person, user] = await Promise.all([
    queryClient.fetchQuery(staffMemberOptions(id, api)).catch(() => null),
    queryClient.fetchQuery(meOptions(api)).catch(() => null),
  ]);
  // Không mở được người này thì phần dưới cũng không có gì để hiện.
  const hasHomes = person !== null;
  await Promise.all([
    person && queryClient.prefetchQuery(activityOptions({ personId: id, page: 1 }, api)),
    hasHomes && queryClient.prefetchQuery(managedListingsOptions(agentHomesFilter(id), api)),
  ]);
  return (
    <>
      <PageHeading
        title={person?.name ?? t('staff.detail')}
        back={<BackLink href={localePath(locale, routes.staff)} label={t('staff.back')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ProfileSplit
          profile={
            <StaffMemberFacts id={id} canManage={user?.role === 'BROKER_ADMIN' && user.id !== id} />
          }
        >
          {hasHomes ? (
            <section aria-labelledby="homes-title" className="flex flex-col gap-4">
              <h2 id="homes-title" className="font-display text-h1 font-light text-balance">
                {t('users.homes')}
              </h2>
              <AgentHomes agentId={id} />
            </section>
          ) : null}
          {person ? (
            <section aria-labelledby="history-title" className="flex flex-col gap-4">
              <h2 id="history-title" className="font-display text-h1 font-light text-balance">
                {t('activity.ofPerson')}
              </h2>
              <PersonActivity id={id} />
            </section>
          ) : null}
        </ProfileSplit>
      </HydrationBoundary>
    </>
  );
}
