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

/**
 * Phần của người đã đăng nhập trên header: nút tên mở ra tài khoản và đăng xuất. Người mua có thêm
 * trái tim mở nhà đã lưu, cùng hình với nút lưu trên từng căn nhà; nhân viên có đường vào khu làm việc trong bảng mở ra. Trong menu điện thoại thì bày hết ra, không mở thêm bảng.
 */
export function AccountMenu({ user, inMenu }: { user: AuthUser; inMenu: boolean }) {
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
      <>
        {isAtWork ? null : (
          <Button asChild variant="onBrand" className="border border-brand-border">
            <AppLink href={main.href} aria-current={isAtMain ? 'page' : undefined}>
              {main.label}
            </AppLink>
          </Button>
        )}
        {staff ? null : (
          <>
            <Button asChild variant="onBrand" className="border border-brand-border">
              <AppLink href={toPath(routes.sentMessages)}>{t('sent.title')}</AppLink>
            </Button>
            <Button asChild variant="onBrand" className="border border-brand-border">
              <AppLink href={toPath(routes.sales)}>{t('mySale.menu')}</AppLink>
            </Button>
          </>
        )}
        {isAtWork ? null : (
          <Button asChild variant="onBrand" className="border border-brand-border">
            <AppLink href={toPath(routes.settings)}>{t('account.settings')}</AppLink>
          </Button>
        )}
        <Button
          variant="onBrand"
          className="col-span-2 border border-brand-border"
          onClick={askToLeave}
        >
          {t('nav.logout')}
        </Button>
        {dialog}
      </>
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
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-full border border-brand-border text-small font-medium"
            >
              {initials(user.displayName)}
            </span>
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
            {isAtWork ? null : (
              <>
                {staff ? (
                  <AppLink href={main.href} className={ROW}>
                    <BriefcaseBusiness aria-hidden className="size-5 text-text-muted" />
                    {main.label}
                  </AppLink>
                ) : (
                  <>
                    <AppLink href={toPath(routes.sentMessages)} className={ROW}>
                      <Mail aria-hidden className="size-5 text-text-muted" />
                      {t('sent.title')}
                    </AppLink>
                    <AppLink href={toPath(routes.sales)} className={ROW}>
                      <HandCoins aria-hidden className="size-5 text-text-muted" />
                      {t('mySale.menu')}
                    </AppLink>
                  </>
                )}
                <AppLink href={toPath(routes.settings)} className={ROW}>
                  <CircleUser aria-hidden className="size-5 text-text-muted" />
                  {t('account.settings')}
                </AppLink>
              </>
            )}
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
