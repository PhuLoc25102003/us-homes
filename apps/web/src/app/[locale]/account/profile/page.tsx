import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { AgentProfile } from '@/features/agents/components/agent-profile';
import { OwnTimeOff } from '@/features/agents/components/time-off';
import { agentProfileOptions } from '@/features/agents/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/profile'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('profile.title'), robots: { index: false, follow: false } };
}

export default async function ProfilePage({ params }: PageProps<'/[locale]/account/profile'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(agentProfileOptions(await sessionApi()));
  return (
    <>
      <PageHeading title={t('profile.title')} intro={t('profile.intro')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <AgentProfile>
          <OwnTimeOff />
        </AgentProfile>
      </HydrationBoundary>
    </>
  );
}
