'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useEffect, type MouseEvent } from 'react';
import { AppLink } from '@/components/common/app-link';
import { useAuthPrompt, type AuthMode } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useLogout, useMe } from '../hooks';
import { isStaff } from '../queries';
import { rememberAccount } from '../remembered-accounts';

interface Props {
  /** Trong menu điện thoại: hai nút rộng bằng nhau. */
  inMenu?: boolean;
}

export function AuthNav({ inMenu = false }: Props) {
  const quiet = inMenu ? 'border border-brand-border' : undefined;
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const me = useMe();
  const logout = useLogout();
  const pathname = usePathname();
  const { setPrompt } = useAuthPrompt();
  const user = me.data;
  useEffect(() => {
    if (user) rememberAccount(user);
  }, [user]);
  const isInAccount = pathname.startsWith(toPath(routes.account));
  const isEntry = pathname === toPath(routes.login) || pathname === toPath(routes.signup);

  const onLogout = () =>
    logout.mutate(undefined, {
      // Tải lại hẳn trang, để dữ liệu khách không còn trên màn hình hay trong bộ nhớ.
      onSuccess: () => {
        if (isInAccount) window.location.assign(toPath(routes.home));
      },
    });

  /** Vẫn là link thật: mở tab mới hay chưa có JS thì tới trang đăng nhập. */
  const openDialog = (mode: AuthMode) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Menu điện thoại nằm trên mọi thứ khác, kể cả hộp đăng nhập.
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    setPrompt({ mode });
  };

  // Hai trang này đã có đúng hai link đó, cỡ rất lớn.
  if (isEntry && !me.data) return null;
  if (me.isPending)
    return <Skeleton className={cn('h-11 bg-brand-fg/10', inMenu ? 'col-span-2' : 'w-20')} />;
  if (me.data) {
    const account = isStaff(me.data)
      ? { href: routes.manageHomes, label: t('account.homes') }
      : { href: routes.savedHomes, label: t('nav.saved') };
    return (
      <>
        {/* Trong khu tài khoản, link này đã có ở menu bên. */}
        {isInAccount ? null : (
          <Button asChild variant="onBrand" className={quiet}>
            <AppLink href={toPath(account.href)}>{account.label}</AppLink>
          </Button>
        )}
        <Button
          variant="onBrand"
          className={cn(quiet, inMenu && isInAccount && 'col-span-2')}
          loading={logout.isPending}
          onClick={onLogout}
        >
          {t('nav.logout')}
        </Button>
      </>
    );
  }
  return (
    <>
      <Button asChild variant="onBrand" className={quiet}>
        <AppLink href={toPath(routes.login)} aria-haspopup="dialog" onClick={openDialog('login')}>
          {t('nav.login')}
        </AppLink>
      </Button>
      <Button asChild variant="highlight" className={inMenu ? undefined : 'mr-4 ml-2'}>
        <AppLink href={toPath(routes.signup)} aria-haspopup="dialog" onClick={openDialog('signup')}>
          {t('nav.signup')}
        </AppLink>
      </Button>
    </>
  );
}
