import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { BackLink } from '@/components/common/back-link';
import { PageHeading } from '@/components/common/page-heading';
import { JoinGroup } from '@/features/listings/components/join-group';
import { Together } from '@/features/listings/components/together';
import {
  savedHomesOptions,
  searchGroupHomesOptions,
  searchGroupOptions,
} from '@/features/listings/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

type Props = PageProps<'/[locale]/account/saved/together'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return {
    title: t('together.title'),
    robots: { index: false, follow: false },
    // Địa chỉ có thể có mã mời, không gửi sang trang khác.
    referrer: 'no-referrer',
  };
}

export default async function TogetherPage({ params, searchParams }: Props) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const { token, page } = await searchParams;
  if (typeof token === 'string') {
    return (
      <>
        <PageHeading title={t('together.title')} />
        <JoinGroup token={token} />
      </>
    );
  }
  const queryClient = getQueryClient();
  const api = await sessionApi();
  await Promise.all([
    queryClient.prefetchQuery(searchGroupOptions(api)),
    queryClient.prefetchQuery(searchGroupHomesOptions(Math.max(1, Number(page) || 1), api)),
    queryClient.prefetchQuery(savedHomesOptions(api)),
  ]);
  return (
    <>
      <PageHeading
        title={t('together.title')}
        intro={t('together.intro')}
        back={<BackLink href={localePath(locale, routes.savedHomes)} label={t('saved.title')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <Together />
      </HydrationBoundary>
    </>
  );
}
