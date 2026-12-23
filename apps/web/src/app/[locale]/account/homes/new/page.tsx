import { BackLink } from '@/components/common/back-link';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';
import { PageHeading } from '@/components/common/page-heading';
import type { Metadata } from 'next';
import { NewListing } from '@/features/listings/components/new-listing';
import { canUploadPhotosOptions } from '@/features/listings/queries';
import { meOptions } from '@/features/auth/queries';
import { assigneesOptions } from '@/lib/api/assignees';
import { sessionApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query-client';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/homes/new'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('manage.addTitle'), robots: { index: false, follow: false } };
}

export default async function NewHomePage({ params }: PageProps<'/[locale]/account/homes/new'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  const isAdmin = user?.role === 'ADMIN';
  const canChoose = isAdmin || user?.role === 'BROKER_ADMIN';
  await Promise.all([
    queryClient.prefetchQuery(canUploadPhotosOptions(api)),
    ...(canChoose ? [queryClient.prefetchQuery(assigneesOptions(api))] : []),
  ]);
  return (
    <>
      <PageHeading
        title={t('manage.addTitle')}
        back={<BackLink href={localePath(locale, routes.manageHomes)} label={t('manage.back')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <NewListing agentChoice={canChoose ? { defaultId: isAdmin ? '' : user.id } : null} />
      </HydrationBoundary>
    </>
  );
}
