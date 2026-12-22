import { PageHeading } from '@/components/common/page-heading';
import type { Metadata } from 'next';
import { AccountSettings } from '@/features/auth/components/account-settings';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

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
  return (
    <>
      <PageHeading title={t('settings.title')} />
      <AccountSettings />
    </>
  );
}
