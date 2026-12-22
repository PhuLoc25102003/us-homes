import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SavedHomes } from '@/features/listings/components/saved-homes';
import { listingKeys, savedHomesOptions } from '@/features/listings/queries';
import { HttpError } from '@/lib/api/http-error';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

const UNAUTHORIZED = 401;

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/saved'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('saved.title'), robots: { index: false, follow: false } };
}

/** Đọc cookie phiên ở server: chưa đăng nhập thì chuyển sang /login ngay, không nháy giao diện. */
export default async function SavedPage({ params }: PageProps<'/[locale]/account/saved'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(savedHomesOptions(await sessionApi()));
  const error = queryClient.getQueryState(listingKeys.saved)?.error;
  if (error instanceof HttpError && error.status === UNAUTHORIZED) {
    redirect(localePath(locale, routes.login));
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t('saved.title')}</h1>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SavedHomes />
      </HydrationBoundary>
    </div>
  );
}
