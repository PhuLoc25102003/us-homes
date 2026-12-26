import { PageHeading } from '@/components/common/page-heading';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { AccountSettings } from '@/features/auth/components/account-settings';
import { devicesOptions, mfaOptions, passkeysOptions, photoOptions } from '@/features/auth/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { getQueryClient } from '@/lib/query-client';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/account/settings'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return { title: t('settings.title'), robots: { index: false, follow: false } };
}

/** Người dùng đã được nạp sẵn ở layout của khu tài khoản. */
export default async function SettingsPage({ params }: PageProps<'/[locale]/account/settings'>) {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  await Promise.all([
    queryClient.prefetchQuery(mfaOptions(api)),
    queryClient.prefetchQuery(passkeysOptions(api)),
    queryClient.prefetchQuery(devicesOptions(api)),
    queryClient.prefetchQuery(photoOptions(api)),
  ]);
  return (
    <>
      <PageHeading title={t('settings.title')} />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <AccountSettings />
      </HydrationBoundary>
    </>
  );
}
