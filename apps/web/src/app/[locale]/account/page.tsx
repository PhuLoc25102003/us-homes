import { redirect } from 'next/navigation';
import { homeOf, meOptions } from '@/features/auth/queries';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

/** Gõ tay `/account` thì tới trang đầu của vai trò mình. Khách được trang đích mời đăng nhập. */
export default async function AccountPage({ params }: PageProps<'/[locale]/account'>) {
  const locale = await requireLocale(params);
  const user = await getQueryClient()
    .fetchQuery(meOptions(await sessionApi()))
    .catch(() => null);
  redirect(localePath(locale, user ? homeOf(user) : routes.savedHomes));
}
