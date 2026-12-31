import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Chat } from '@/features/leads/components/chat';
import { AllTexts } from '@/lib/i18n/all-texts';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';

type Props = PageProps<'/[locale]/chat'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return {
    title: t('chat.title'),
    robots: { index: false, follow: false },
    // Mã trong địa chỉ là quyền xem, không gửi sang trang khác.
    referrer: 'no-referrer',
  };
}

export default async function ChatPage({ params, searchParams }: Props) {
  // CSP của trang này cần nonce mới cho mỗi request, nên không được render tĩnh.
  await connection();
  const locale = await requireLocale(params);
  const { token } = await searchParams;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <AllTexts locale={locale}>
        <Chat token={typeof token === 'string' ? token : ''} />
      </AllTexts>
    </div>
  );
}
