import { BackToHomes } from '../_components/back-to-homes';
import { PageHeading } from '@/components/common/page-heading';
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
      <PageHeading title={t('manage.addTitle')} back={<BackToHomes locale={locale} t={t} />} />
      <ListingForm />
    </>
  );
}
