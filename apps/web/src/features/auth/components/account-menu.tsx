'use client';

import { BriefcaseBusiness, CircleUser, HandCoins, Heart, LogOut, Mail } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuthUser } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip } from '@/components/ui/tooltip';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, initials } from '@/lib/utils';
import { isStaff } from '../queries';
import { LogoutDialog } from './logout-dialog';

const ROW =
  'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-start transition-colors hover:bg-surface-muted';
const MENU_ROW =
  'flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 text-start font-medium transition-colors hover:bg-brand-fg/10 aria-[current]:font-semibold';

export interface AccountMenuProps {
  user: AuthUser;
  inMenu: boolean;
}

function Initials({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full border border-brand-border text-small font-medium"
    >
      {initials(name)}
    </span>
  );
}

/**
 * Phần của người đã đăng nhập trên header: nút tên mở ra tài khoản và đăng xuất. Người mua có thêm
 * trái tim mở nhà đã lưu, cùng hình với nút lưu trên từng căn nhà; nhân viên có đường vào khu làm việc trong bảng mở ra. Trong menu điện thoại thì bày hết ra, không mở thêm bảng.
 */
export default function AccountMenu({ user, inMenu }: AccountMenuProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  const staff = isStaff(user);
  // Trong khu làm việc, cột bên trái hoặc thanh dưới đáy đã có đủ các trang: ở đây chỉ còn đăng xuất.
  const isAtWork = staff && pathname.startsWith(toPath(routes.account));
  // Tên chung cho cả khu, mở ra trang Overview.
  const main = staff
    ? { href: toPath(routes.overview), label: t('nav.workspace') }
    : { href: toPath(routes.savedHomes), label: t('nav.saved') };

  /** Trang của người này, cùng thứ tự ở bảng trên máy tính và menu điện thoại. */
  const pages = isAtWork
    ? []
    : [
        ...(staff
          ? [{ ...main, Icon: BriefcaseBusiness }]
          : [
              { href: toPath(routes.sentMessages), label: t('sent.title'), Icon: Mail },
              { href: toPath(routes.sales), label: t('mySale.menu'), Icon: HandCoins },
            ]),
        { href: toPath(routes.settings), label: t('account.settings'), Icon: CircleUser },
      ];

  const isAtMain = pathname === main.href;

  const askToLeave = (event: MouseEvent<HTMLElement>) => {
    // Menu điện thoại nằm trên mọi thứ khác. Đóng nó thì con trỏ về nút mở menu.
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    opener.current = trigger.current ?? document.activeElement;
    setIsOpen(false);
    setIsLeaving(true);
  };

  const dialog = (
    <LogoutDialog
      email={user.email}
      isOpen={isLeaving}
      onOpenChange={setIsLeaving}
      onClosed={() => {
        if (opener.current instanceof HTMLElement) opener.current.focus();
      }}
    />
  );

  if (inMenu) {
    return (
      <div className="col-span-2 overflow-hidden rounded-xl bg-brand-fg/10">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <Initials name={user.displayName} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{user.displayName}</p>
            <p className="truncate text-small text-brand-muted">{user.email}</p>
          </div>
        </div>
        <ul className="border-t border-brand-border/40 py-1.5">
          {(staff ? pages : [{ ...main, Icon: Heart }, ...pages]).map(({ href, label, Icon }) => (
            <li key={href}>
              <AppLink
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                className={MENU_ROW}
              >
                <Icon aria-hidden className="size-5 text-brand-muted" />
                {label}
              </AppLink>
            </li>
          ))}
          <li>
            <button type="button" onClick={askToLeave} className={MENU_ROW}>
              <LogOut aria-hidden className="size-5 text-brand-muted rtl:-scale-x-100" />
              {t('nav.logout')}
            </button>
          </li>
        </ul>
        {dialog}
      </div>
    );
  }
  return (
    <>
      {staff ? null : (
        <Tooltip label={main.label}>
          <Button asChild variant="onBrand" size="icon">
            <AppLink href={main.href} aria-current={isAtMain ? 'page' : undefined}>
              <Heart aria-hidden className={cn('size-5', isAtMain && 'fill-current')} />
              <span className="sr-only">{main.label}</span>
            </AppLink>
          </Button>
        </Tooltip>
      )}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button ref={trigger} variant="onBrand" size="icon" className="me-4 ms-1">
            <Initials name={user.displayName} />
            <span className="sr-only">{t('nav.accountMenu')}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label={t('nav.accountMenu')}
          className="z-40 w-72 p-2"
          // Hộp hỏi lại đang mở ra: không giành con trỏ của nó.
          onCloseAutoFocus={(event) => isLeaving && event.preventDefault()}
        >
          <div className="border-b border-border px-3 pt-2 pb-3">
            <p className="font-medium break-words">{user.displayName}</p>
            <p className="text-small break-all text-text-muted">{user.email}</p>
          </div>
          <div className="pt-2" onClick={() => setIsOpen(false)}>
            {pages.map(({ href, label, Icon }) => (
              <AppLink key={href} href={href} className={ROW}>
                <Icon aria-hidden className="size-5 text-text-muted" />
                {label}
              </AppLink>
            ))}
            <button type="button" onClick={askToLeave} className={ROW}>
              <LogOut aria-hidden className="size-5 text-text-muted" />
              {t('nav.logout')}
            </button>
          </div>
        </PopoverContent>
      </Popover>
      {dialog}
    </>
  );
}
