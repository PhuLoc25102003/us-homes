import { redirect } from 'next/navigation';
import { requireLocale } from '@/lib/i18n/params';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

/** Link trong mail đã gửi trước đây: khách giờ mở ngay trong hộp thư. */
export default async function ClientPage({ params }: PageProps<'/[locale]/account/inbox/[id]'>) {
  const locale = await requireLocale(params);
  redirect(localePath(locale, routes.client((await params).id)));
}
