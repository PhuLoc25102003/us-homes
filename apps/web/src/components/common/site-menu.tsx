'use client';

import { Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';

interface Props {
  links: { href: string; label: string }[];
  children: ReactNode;
}

/**
 * Menu cho màn hẹp, dùng `popover` của trình duyệt: phím Esc, bấm ra ngoài, trả focus và
 * `aria-expanded` có sẵn, mở được cả khi chưa có JS.
 */
export function SiteMenu({ links, children }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const pathname = usePathname();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <div className="md:hidden">
      <Button variant="onBrand" size="icon" popoverTarget={id} aria-label={t('nav.openMenu')}>
        <Menu aria-hidden className="size-6" />
      </Button>
      {/* `key` theo đường dẫn: sang trang khác thì menu tự đóng. */}
      <div
        key={pathname}
        ref={panel}
        id={id}
        popover="auto"
        className="on-brand inset-x-0 top-0 bottom-auto m-0 w-full max-w-none border-0 p-0 shadow-md backdrop:bg-overlay"
      >
        <nav
          aria-label={t('nav.main')}
          className="gutter flex flex-col items-start gap-2 pt-3 pb-6"
        >
          <Button
            variant="onBrand"
            size="icon"
            className="self-end"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label={t('nav.closeMenu')}
          >
            <X aria-hidden className="size-6" />
          </Button>
          {links.map(({ href, label }) => (
            <AppLink
              key={href}
              href={href}
              onClick={() => panel.current?.hidePopover()}
              className="flex min-h-14 w-full items-center border-b border-brand-border px-4 text-h2"
            >
              {label}
            </AppLink>
          ))}
          {children}
        </nav>
      </div>
    </div>
  );
}
