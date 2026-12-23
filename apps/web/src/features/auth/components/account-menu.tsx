'use client';

import { CircleUser, Heart, House, LayoutDashboard, LogOut, Mail } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { AuthUser } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, initials } from '@/lib/utils';
import { isAgent, isStaff } from '../queries';
import { LogoutDialog } from './logout-dialog';

const ROW =
  'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left transition-colors hover:bg-surface-muted';

/**
 * Phần của người đã đăng nhập trên header: nút tên mở ra tài khoản và đăng xuất. Người mua có thêm
 * link nhà đã lưu bên cạnh; việc của nhân viên nằm trong bảng mở ra. Trong menu điện thoại thì bày hết ra, không mở thêm bảng.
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
  const main = staff
    ? { href: toPath(routes.manageHomes), label: t('account.homes') }
    : { href: toPath(routes.savedHomes), label: t('nav.saved') };

  const askToLeave = (event: MouseEvent<HTMLElement>) => {
    // Menu điện thoại nằm trên mọi thứ khác. Đóng nó thì con trỏ về nút mở menu.
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    opener.current = trigger.current ?? document.activeElement;
    setIsOpen(false);
    setIsLeaving(true);
  };

  const mainLink = (
    <Button asChild variant="onBrand" className={inMenu ? 'border border-brand-border' : undefined}>
      <AppLink href={main.href} aria-current={pathname === main.href ? 'page' : undefined}>
        {main.label}
      </AppLink>
    </Button>
  );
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
        {mainLink}
        {staff ? null : (
          <Button asChild variant="onBrand" className="border border-brand-border">
            <AppLink href={toPath(routes.sentMessages)}>{t('sent.title')}</AppLink>
          </Button>
        )}
        <Button asChild variant="onBrand" className="border border-brand-border">
          <AppLink href={toPath(routes.settings)}>{t('account.settings')}</AppLink>
        </Button>
        <Button
          variant="onBrand"
          className={cn('border border-brand-border', staff && 'col-span-2')}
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
      {staff ? null : mainLink}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button ref={trigger} variant="onBrand" size="icon" className="mr-4 ml-1">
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
            {staff ? (
              <>
                {isAgent(user) ? (
                  <AppLink href={toPath(routes.overview)} className={ROW}>
                    <LayoutDashboard aria-hidden className="size-5 text-text-muted" />
                    {t('overview.title')}
                  </AppLink>
                ) : null}
                <AppLink href={main.href} className={ROW}>
                  <House aria-hidden className="size-5 text-text-muted" />
                  {main.label}
                </AppLink>
                <AppLink href={toPath(routes.savedHomes)} className={ROW}>
                  <Heart aria-hidden className="size-5 text-text-muted" />
                  {t('nav.saved')}
                </AppLink>
              </>
            ) : (
              <AppLink href={toPath(routes.sentMessages)} className={ROW}>
                <Mail aria-hidden className="size-5 text-text-muted" />
                {t('sent.title')}
              </AppLink>
            )}
            <AppLink href={toPath(routes.settings)} className={ROW}>
              <CircleUser aria-hidden className="size-5 text-text-muted" />
              {t('account.settings')}
            </AppLink>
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
