'use client';

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingState } from '@/components/common/state-views';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** Lưới card nhà, dùng chung cho mọi danh sách. Mỗi phần tử con là một `li`. */
export function ListingGrid({ children }: { children: ReactNode }) {
  return (
    // Số cột theo bề rộng thật của chỗ đặt: khu tài khoản có menu bên nên hẹp hơn màn hình.
    <div className="@container">
      <ul className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @min-[88rem]:grid-cols-4">
        {children}
      </ul>
    </div>
  );
}

/** Đặt vào `className` của `ListingCard` nằm trong `ListingWithActions`: khung ngoài đã lo viền và bóng. */
export const INNER_CARD =
  'rounded-b-none border-0 shadow-none hover:translate-y-0 hover:shadow-none';

/**
 * Thẻ nhà và các nút của riêng nhà đó, chung một khung. Hai hàng con chung với cả lưới: phần dưới dài
 * ngắn khác nhau thì thẻ ở trên vẫn thẳng hàng.
 */
export function ListingWithActions({
  card,
  children,
  className,
}: {
  card: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(
        'row-span-2 grid grid-rows-subgrid gap-y-0 rounded-lg border border-border bg-surface shadow-sm',
        className,
      )}
    >
      {card}
      <div className="min-w-0 border-t border-border p-2">{children}</div>
    </li>
  );
}

/** Khung chờ của lưới, đúng hình `ListingCard` để nội dung hiện ra không làm nhảy trang. */
export function ListingGridSkeleton({ count = 6 }: { count?: number }) {
  const { t } = useTranslation();
  return (
    <LoadingState label={t('search.loading')}>
      <ListingGrid>
        {Array.from({ length: count }, (_, index) => (
          <li
            key={index}
            aria-hidden
            className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm"
          >
            <Skeleton className="aspect-[3/2] rounded-none" />
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </li>
        ))}
      </ListingGrid>
    </LoadingState>
  );
}
