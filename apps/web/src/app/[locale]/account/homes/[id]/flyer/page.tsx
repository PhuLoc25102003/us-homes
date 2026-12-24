import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { BackLink } from '@/components/common/back-link';
import { PageHeading } from '@/components/common/page-heading';
import { env } from '@/env';
import { fetchSiteBrokerage } from '@/features/agents/queries';
import { Flyer } from '@/features/listings/components/flyer';
import { managedListingOptions } from '@/features/listings/queries';
import { publicApi, sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

type Props = PageProps<'/[locale]/account/homes/[id]/flyer'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return { title: t('flyer.title'), robots: { index: false, follow: false } };
}

export default async function FlyerPage({ params, searchParams }: Props) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { sheet } = await searchParams;
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const [brokerage] = await Promise.all([
    fetchSiteBrokerage(publicApi({ revalidate: 300, tags: ['brokerage'] })),
    queryClient.prefetchQuery(managedListingOptions(id, await sessionApi())),
  ]);
  return (
    <>
      <div className="print:hidden">
        <PageHeading
          title={t('flyer.title')}
          intro={t('flyer.intro')}
          back={
            <BackLink
              href={localePath(locale, routes.editHome(id))}
              label={t('manage.editTitle')}
            />
          }
        />
      </div>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Flyer
          id={id}
          sheet={sheet === 'sign' ? 'sign' : 'flyer'}
          brokerage={brokerage}
          siteUrl={env.SITE_URL}
        />
      </HydrationBoundary>
    </>
  );
}
