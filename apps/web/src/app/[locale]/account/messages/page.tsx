import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { PageHeading } from '@/components/common/page-heading';
import { SentMessages } from '@/features/leads/components/sent-messages';
import { clientThreadsOptions } from '@/features/leads/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/messages'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('sent.title'), robots: { index: false, follow: false } };
}

export default async function SentMessagesPage({
  params,
}: PageProps<'/[locale]/account/messages'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchInfiniteQuery(clientThreadsOptions(await sessionApi()));
  return (
    <>
      <PageHeading title={t('sent.title')} intro={t('sent.intro')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SentMessages />
      </HydrationBoundary>
    </>
  );
}
