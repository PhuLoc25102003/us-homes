import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { BrokerageForm } from '@/features/agents/components/brokerage-form';
import { brokerageOptions } from '@/features/agents/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/brokerage'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('brokerage.title'), robots: { index: false, follow: false } };
}

export default async function BrokeragePage({ params }: PageProps<'/[locale]/account/brokerage'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(brokerageOptions(await sessionApi()));
  return (
    <>
      <PageHeading title={t('brokerage.title')} intro={t('brokerage.intro')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <BrokerageForm />
      </HydrationBoundary>
    </>
  );
}
