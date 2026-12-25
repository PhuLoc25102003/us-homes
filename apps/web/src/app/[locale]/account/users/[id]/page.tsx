import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { ProfileSplit } from '@/components/common/profile-split';
import { PageHeading } from '@/components/common/page-heading';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';
import { ResetMfaButton } from '@/features/agents/components/reset-staff-mfa';
import { UserFacts } from '@/features/users/components/user-facts';
import { userOptions } from '@/features/users/queries';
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
}: PageProps<'/[locale]/account/users/[id]'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('users.detail'), robots: { index: false, follow: false } };
}

export default async function UserPage({ params }: PageProps<'/[locale]/account/users/[id]'>) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const person = await queryClient.fetchQuery(userOptions(id, api)).catch(() => null);
  // Không mở được người này thì phần dưới cũng không có gì để hiện.
  const hasHomes = person?.role === 'AGENT' || person?.role === 'BROKER_ADMIN';
  await Promise.all([
    person && queryClient.prefetchQuery(activityOptions({ personId: id, page: 1 }, api)),
    hasHomes && queryClient.prefetchQuery(managedListingsOptions(agentHomesFilter(id), api)),
  ]);
  return (
    <>
      <PageHeading
        title={person?.name ?? t('users.detail')}
        back={<BackLink href={localePath(locale, routes.users)} label={t('users.back')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ProfileSplit
          profile={
            <UserFacts id={id} resetMfa={<ResetMfaButton id={id} name={person?.name ?? ''} />} />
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
