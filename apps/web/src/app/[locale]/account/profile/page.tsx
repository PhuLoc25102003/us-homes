import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { AgentProfile } from '@/features/agents/components/agent-profile';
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
      <div>
        <h1 className="text-h1 font-semibold">{t('profile.title')}</h1>
        <p className="mt-2 max-w-[65ch] text-text-muted">{t('profile.intro')}</p>
      </div>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <AgentProfile />
      </HydrationBoundary>
    </>
  );
}
