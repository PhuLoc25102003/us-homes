import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { BackLink } from '@/components/common/back-link';
import { PageHeading } from '@/components/common/page-heading';
import { VisitNotes } from '@/features/listings/components/visit-notes';
import { savedHomesOptions } from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

type Props = PageProps<'/[locale]/account/saved/[id]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return { title: t('visit.title'), robots: { index: false, follow: false } };
}

export default async function VisitNotesPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { id } = await params;
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(savedHomesOptions(await sessionApi()));
  return (
    <>
      <PageHeading
        title={t('visit.title')}
        intro={t('visit.intro')}
        back={<BackLink href={localePath(locale, routes.savedHomes)} label={t('saved.title')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <VisitNotes id={id} />
      </HydrationBoundary>
    </>
  );
}
