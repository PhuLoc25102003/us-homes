import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AccountNav } from '@/features/auth/components/account-nav';
import { meOptions } from '@/features/auth/queries';
import { sessionApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query-client';

/** Nạp sẵn người dùng để menu có ngay, không nhảy trang. */
export default async function AccountLayout({ children }: LayoutProps<'/[locale]/account'>) {
  const queryClient = getQueryClient();
  const user = await queryClient.fetchQuery(meOptions(await sessionApi())).catch(() => null);
  // Cookie phiên ngắn hạn có thể vừa hết: để trình duyệt tự gia hạn thay vì kết luận là khách.
  if (!user) queryClient.clear();
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div className="flex flex-col gap-6">
        <AccountNav />
        {children}
      </div>
    </HydrationBoundary>
  );
}
