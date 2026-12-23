import type { Metadata } from 'next';
import { connection } from 'next/server';
import { JoinStaff } from '@/features/auth/components/join-staff';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

export async function generateMetadata({ params }: PageProps<'/[locale]/join'>): Promise<Metadata> {
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return {
    title: t('join.pageTitle'),
    robots: { index: false, follow: false },
    // Địa chỉ có mã dùng một lần, không gửi sang trang khác.
    referrer: 'no-referrer',
  };
}

export default async function JoinPage({ params, searchParams }: PageProps<'/[locale]/join'>) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  await requireLocale(params);
  const { token } = await searchParams;
  return <JoinStaff token={typeof token === 'string' ? token : ''} />;
}
