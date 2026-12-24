import 'server-only';
import { redirect } from 'next/navigation';
import { sessionApi } from '@/lib/api/server';
import type { Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { homeOf, meOptions } from './queries';
import { getQueryClient } from '@/lib/query-client';

/** Đã đăng nhập thì không hiện form đăng nhập, đăng ký nữa. Không hỏi được API thì vẫn hiện form. */
export async function redirectSignedIn(locale: Locale) {
  const user = await getQueryClient()
    .fetchQuery(meOptions(await sessionApi()))
    .catch(() => null);
  if (user) redirect(localePath(locale, homeOf(user)));
}
