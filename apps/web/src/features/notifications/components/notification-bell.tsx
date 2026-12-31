'use client';

import { Bell } from 'lucide-react';
import dynamic from 'next/dynamic';

/** Cùng chỗ, cùng hình với chuông thật, để header không nhảy khi chuông tới. */
function BellPlaceholder() {
  return (
    <span aria-hidden className="grid size-11 place-items-center">
      <Bell className="size-5" />
    </span>
  );
}

/**
 * Header có ở mọi trang mà khách chưa đăng nhập không có chuông, nên chuông và bảng việc mới tải riêng.
 * Không tải được thì để hình đứng yên: header nằm ngoài `error.tsx`, lỗi ở đây sẽ thay cả trang.
 */
export const NotificationBell = dynamic(
  () => import('./notification-bell-inner').catch(() => ({ default: BellPlaceholder })),
  { ssr: false, loading: BellPlaceholder },
);
