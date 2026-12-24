'use client';

import { Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';

interface Props {
  links: { href: string; label: string }[];
  title: string;
  /** Hai nút ngang nhau: đăng nhập và đăng ký, hoặc trang của tôi và đăng xuất. */
  account: ReactNode;
  /** Sáng tối, ngôn ngữ. */
  settings: ReactNode;
}

/** Dòng sau vào trễ hơn dòng trước một nhịp. */
const rowDelay = (row: number) => ({ animationDelay: `${40 + row * 30}ms` });

/**
 * Menu cho màn hẹp, dùng `popover` của trình duyệt: phím Esc, bấm ra ngoài, trả focus và
 * `aria-expanded` có sẵn, mở được cả khi chưa có JS.
 */
export function SiteMenu({ links, title, account, settings }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <div className="lg:hidden">
      <Button variant="onBrand" size="icon" popoverTarget={id} aria-label={t('nav.openMenu')}>
        <Menu aria-hidden className="size-6" />
      </Button>
      {/* `key` theo đường dẫn: sang trang khác thì menu tự đóng. */}
      <div
        key={pathname}
        ref={panel}
        id={id}
        popover="auto"
        className="menu-panel on-brand inset-x-0 top-0 bottom-auto m-0 max-h-dvh w-full max-w-none overflow-y-auto border-0 p-0 shadow-md backdrop:bg-overlay"
      >
        <nav aria-label={t('nav.main')} className="gutter flex flex-col pt-3 pb-4">
          {/* Cùng chỗ với logo và nút mở menu của header, nên mở menu không thấy gì nhảy. */}
          <div className="flex items-center justify-between">
            <span className="text-h2 font-bold tracking-tight">{title}</span>
            <Button
              variant="onBrand"
              size="icon"
              popoverTarget={id}
              popoverTargetAction="hide"
              aria-label={t('nav.closeMenu')}
            >
              <X aria-hidden className="size-6" />
            </Button>
          </div>
          <ul className="mt-2 divide-y divide-brand-border/40">
            {links.map(({ href, label }, row) => (
              <li key={href} className="menu-row" style={rowDelay(row)}>
                <AppLink
                  href={href}
                  onClick={() => panel.current?.hidePopover()}
                  className="flex min-h-14 items-center text-h2"
                >
                  {label}
                </AppLink>
              </li>
            ))}
          </ul>
          <div
            className="menu-row mt-4 grid grid-cols-2 gap-3 empty:hidden"
            style={rowDelay(links.length)}
          >
            {account}
          </div>
          <div
            className="menu-row -mx-4 mt-3 flex flex-col items-start"
            style={rowDelay(links.length + 1)}
          >
            {settings}
          </div>
        </nav>
      </div>
    </div>
  );
}
