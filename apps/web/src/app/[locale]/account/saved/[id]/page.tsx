import { redirect } from 'next/navigation';
import { requireLocale } from '@/lib/i18n/params';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

/** Link cũ của trang ghi chép khi đi xem nhà: giờ là hộp mở ngay trên trang nhà đã lưu. */
export default async function VisitNotesPage({
  params,
}: PageProps<'/[locale]/account/saved/[id]'>) {
  const locale = await requireLocale(params);
  redirect(localePath(locale, routes.homeNotes((await params).id)));
}
