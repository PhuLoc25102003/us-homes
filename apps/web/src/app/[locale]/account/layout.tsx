import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AccountNav } from '@/features/auth/components/account-nav';
import { NewCount } from '@/features/leads/components/new-count';
import { SeedMe } from '@/features/auth/components/seed-me';
import { isAgent, meOptions } from '@/features/auth/queries';
import { inboxCountsOptions } from '@/features/leads/queries';
import { sessionApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query-client';

/** Nạp sẵn người dùng để menu có ngay, không nhảy trang. */
export default async function AccountLayout({ children }: LayoutProps<'/[locale]/account'>) {
  // Không đọc được thì để trình duyệt tự hỏi lại, thay vì kết luận là khách.
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  // Trang bên trong cũng nạp số này. Menu ở server mà thiếu nó thì trình duyệt dựng khác server, và
  // React dựng lại cả trang, mất luôn theme đang chọn.
  const counts = getQueryClient();
  if (user && isAgent(user)) await counts.prefetchQuery(inboxCountsOptions(api));
  return (
    <SeedMe user={user}>
      <div
        data-full-bleed="below-header"
        className="gutter grid min-h-[70vh] gap-x-16 py-8 content-start lg:py-12 lg:has-data-side-nav:grid-cols-[13rem_minmax(0,1fr)] print:block print:min-h-0 print:p-0"
      >
        <HydrationBoundary state={dehydrate(counts)}>
          <AccountNav inboxBadge={<NewCount of="all" />} />
        </HydrationBoundary>
        <div className="flex min-w-0 flex-col gap-6 lg:gap-8">{children}</div>
      </div>
    </SeedMe>
  );
}
