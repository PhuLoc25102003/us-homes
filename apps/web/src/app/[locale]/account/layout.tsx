import { AccountNav } from '@/features/auth/components/account-nav';
import { SeedMe } from '@/features/auth/components/seed-me';
import { meOptions } from '@/features/auth/queries';
import { sessionApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query-client';

/** Nạp sẵn người dùng để menu có ngay, không nhảy trang. */
export default async function AccountLayout({ children }: LayoutProps<'/[locale]/account'>) {
  // Không đọc được thì để trình duyệt tự hỏi lại, thay vì kết luận là khách.
  const user = await getQueryClient()
    .fetchQuery(meOptions(await sessionApi()))
    .catch(() => null);
  return (
    <SeedMe user={user}>
      <div className="flex flex-col gap-6">
        <AccountNav />
        {children}
      </div>
    </SeedMe>
  );
}
