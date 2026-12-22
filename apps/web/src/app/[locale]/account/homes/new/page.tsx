import type { Metadata } from 'next';
import { connection } from 'next/server';
import { ListingForm } from '@/features/listings/components/listing-form';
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
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { t } = await getT(locale);
  return (
    <>
      <h1 className="text-h1 font-semibold">{t('manage.addTitle')}</h1>
      <ListingForm />
    </>
  );
}
