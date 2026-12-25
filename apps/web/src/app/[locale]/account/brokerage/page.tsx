import { redirect } from 'next/navigation';
import { requireLocale } from '@/lib/i18n/params';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

/** Địa chỉ cũ: thông tin công ty nay nằm cùng trang với nhân viên. */
export default async function BrokeragePage({ params }: PageProps<'/[locale]/account/brokerage'>) {
  redirect(localePath(await requireLocale(params), routes.staff));
}
