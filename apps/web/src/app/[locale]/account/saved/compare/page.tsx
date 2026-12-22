import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppLink } from '@/components/common/app-link';
import { PageHeading } from '@/components/common/page-heading';
import { compareParser, serializeCompared } from '@/features/listings/compare';
import { CompareHomes } from '@/features/listings/components/compare-homes';
import { listingDetailOptions, savedHomesOptions } from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
import { isFeatureOn } from '@/lib/feature-flags';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

type Props = PageProps<'/[locale]/account/saved/compare'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return { title: t('compare.title'), robots: { index: false, follow: false } };
}

export default async function ComparePage({ params, searchParams }: Props) {
  const locale = await requireLocale(params);
  if (!(await isFeatureOn('compareHomes'))) notFound();
  const { t } = await getT(locale);
  const homes = compareParser.parseServerSide((await searchParams).homes);
  const api = await sessionApi();
  const queryClient = getQueryClient();
  await Promise.all([
    queryClient.prefetchQuery(savedHomesOptions(api)),
    ...homes.map((id) => queryClient.prefetchQuery(listingDetailOptions(id, api))),
  ]);
  return (
    <>
      <PageHeading
        title={t('compare.title')}
        back={
          <AppLink
            href={serializeCompared(localePath(locale, routes.savedHomes), { homes })}
            className="-ml-1 inline-flex min-h-11 items-center gap-1 text-text-muted hover:text-text"
          >
            <ChevronLeft aria-hidden className="size-5" />
            {t('saved.title')}
          </AppLink>
        }
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CompareHomes />
      </HydrationBoundary>
    </>
  );
}
