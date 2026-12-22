'use client';

import Link, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

/** Thanh tiến trình trên đỉnh màn hình. Chuyển trang nhanh hơn 150 ms thì không kịp hiện. */
function LinkProgress() {
  const { t } = useTranslation();
  const { pending } = useLinkStatus();
  if (!pending) return null;
  // Đưa ra `body` để không bị khung chứa link cắt mất.
  return createPortal(
    <div role="progressbar" aria-label={t('states.loading')} className="route-progress" />,
    document.body,
  );
}

/** Link nội bộ của toàn web: như `next/link`, thêm báo hiệu đang chuyển trang. */
export function AppLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <LinkProgress />
    </Link>
  );
}
