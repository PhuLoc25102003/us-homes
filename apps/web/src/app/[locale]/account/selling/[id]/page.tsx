import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { BackLink } from '@/components/common/back-link';
import { SaleReport } from '@/features/listings/components/home-report';
import { saleReportOptions } from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

type Props = PageProps<'/[locale]/account/selling/[id]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return { title: t('report.title'), robots: { index: false, follow: false } };
}

export default async function SaleReportPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(saleReportOptions(id, await sessionApi()));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SaleReport
        saleId={id}
        back={<BackLink href={localePath(locale, routes.sale(id))} label={t('mySale.title')} />}
      />
    </HydrationBoundary>
  );
}
