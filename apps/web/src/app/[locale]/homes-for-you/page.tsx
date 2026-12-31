import type { Metadata } from 'next';
import { connection } from 'next/server';
import { HomesForYou } from '@/features/listings/components/homes-for-you';
import { AllTexts } from '@/lib/i18n/all-texts';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

type Props = PageProps<'/[locale]/homes-for-you'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return {
    title: t('forYou.title'),
    robots: { index: false, follow: false },
    // Mã trong địa chỉ là quyền xem, không gửi sang trang khác.
    referrer: 'no-referrer',
  };
}

export default async function HomesForYouPage({ params, searchParams }: Props) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { token } = await searchParams;
  return (
    <div className="flex flex-col gap-8">
      <AllTexts locale={locale}>
        <HomesForYou token={typeof token === 'string' ? token : ''} />
      </AllTexts>
    </div>
  );
}
