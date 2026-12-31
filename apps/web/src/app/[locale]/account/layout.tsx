import { cookies } from 'next/headers';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AccountNav } from '@/features/auth/components/account-nav';
import { NewCount } from '@/features/leads/components/new-count';
import { SeedMe } from '@/features/auth/components/seed-me';
import { isMiniValue, NAV_COOKIE } from '@/features/auth/nav-size';
import { isAgent, isStaff, meOptions } from '@/features/auth/queries';
import { inboxCountsOptions } from '@/features/leads/queries';
import { sessionApi } from '@/lib/api/server';
import { AllTexts } from '@/lib/i18n/all-texts';
import { requireLocale } from '@/lib/i18n/params';
import { getQueryClient } from '@/lib/query-client';
import { cn } from '@/lib/utils';

/**
 * Nạp sẵn người dùng để menu có ngay, không nhảy trang. Nhân viên làm việc với bảng và hộp thư nên khu của họ
 * dùng hết bề ngang màn hình, menu sát mép; khách thì giữ lề như các trang công khai.
 */
export default async function AccountLayout({
  children,
  params,
}: LayoutProps<'/[locale]/account'>) {
  const locale = await requireLocale(params);
  // Không đọc được thì để trình duyệt tự hỏi lại, thay vì kết luận là khách.
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const user = await queryClient.fetchQuery(meOptions(api)).catch(() => null);
  // Trang bên trong cũng nạp số này. Menu ở server mà thiếu nó thì trình duyệt dựng khác server, và
  // React dựng lại cả trang, mất luôn theme đang chọn.
  const counts = getQueryClient();
  if (user && isAgent(user)) await counts.prefetchQuery(inboxCountsOptions(api));
  const isNavMini = isMiniValue((await cookies()).get(NAV_COOKIE)?.value);
  const isWork = user !== null && isStaff(user);
  return (
    <AllTexts locale={locale}>
      <SeedMe user={user}>
        <div
          data-full-bleed={isWork ? 'wide' : 'below-header'}
          data-workspace={isWork ? '' : undefined}
          className={cn(
            // Cao tới sát chân trang, để cột menu không bị cụt khi trang ngắn trên màn hình cao.
            'grid min-h-[70vh] flex-1 content-start print:block print:min-h-0 print:p-0',
            isWork
              ? 'px-4 py-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:content-stretch lg:overflow-x-clip lg:p-0'
              : 'gutter gap-x-16 py-8 lg:py-12 lg:has-data-side-nav:grid-cols-[13rem_minmax(0,1fr)]',
          )}
        >
          <HydrationBoundary state={dehydrate(counts)}>
            <AccountNav inboxBadge={<NewCount of="all" />} isMiniAtFirst={isNavMini} />
          </HydrationBoundary>
          <div
            data-work-area
            className={cn(
              'flex min-w-0 flex-col gap-6',
              // Nền kín và nằm trên cột menu, để che phần tên khi menu thu gọn.
              isWork
                ? 'lg:relative lg:z-1 lg:border-s lg:border-border lg:bg-bg lg:px-8 lg:py-6 print:border-0 print:p-0 2xl:px-10'
                : 'lg:gap-8',
            )}
          >
            {children}
          </div>
        </div>
      </SeedMe>
    </AllTexts>
  );
}
