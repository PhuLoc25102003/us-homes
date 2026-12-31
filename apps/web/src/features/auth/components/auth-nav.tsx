'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useSyncExternalStore, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { useAuthPrompt, type AuthMode } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useMe } from '@/lib/use-me';
import { rememberAccount } from '../remembered-accounts';
import type { AccountMenuProps } from './account-menu';
import { preloadAuthForm } from './auth-dialog';

const subscribe = () => () => {};

/** Không tải được menu: vẫn còn tên và đường vào khu tài khoản, bằng một lần tải hẳn trang mới. */
function AccountLink({ user, inMenu }: AccountMenuProps) {
  const toPath = useLocalePath();
  return (
    <Button asChild variant="onBrand" className={cn('min-w-0', inMenu && 'col-span-2')}>
      <a href={toPath(routes.settings)}>
        <span className="max-w-40 truncate">{user.displayName}</span>
      </a>
    </Button>
  );
}

/** Khách chưa đăng nhập không cần menu này nên tải riêng. */
const AccountMenu = dynamic<AccountMenuProps>(() =>
  import('./account-menu').catch(() => ({ default: AccountLink })),
);

interface Props {
  /** Trong menu điện thoại: hai nút rộng bằng nhau. */
  inMenu?: boolean;
}

export function AuthNav({ inMenu = false }: Props) {
  const quiet = inMenu ? 'border border-brand-border' : undefined;
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const me = useMe();
  const pathname = usePathname();
  const { setPrompt } = useAuthPrompt();
  /**
   * Server chưa biết ai đang xem nên vẽ khung chờ. Khu tài khoản lại đưa người dùng vào cache ngay khi
   * render, có thể trước lúc header gắn xong: khi đó header phải giống bản server, nếu không React dựng
   * lại cả trang và mất chữ đang gõ.
   */
  const isHydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const user = isHydrated ? me.data : undefined;
  useEffect(() => {
    if (user) rememberAccount(user);
  }, [user]);
  const isEntry = pathname === toPath(routes.login) || pathname === toPath(routes.signup);

  const openDialog = (mode: AuthMode) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Menu điện thoại nằm trên mọi thứ khác, kể cả hộp đăng nhập.
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    setPrompt({ mode });
  };

  /** Vẫn là link thật: mở tab mới hay chưa có JS thì tới trang đăng nhập. */
  const linkTo = (mode: AuthMode) => ({
    href: toPath(routes[mode]),
    'aria-haspopup': 'dialog' as const,
    onPointerEnter: preloadAuthForm,
    onFocus: preloadAuthForm,
    onClick: openDialog(mode),
  });

  // Hai trang này đã có đúng hai link đó, cỡ rất lớn.
  if (isEntry && !user) return null;
  const waiting = (
    <Skeleton className={cn('h-11 bg-brand-fg/10', inMenu ? 'col-span-2' : 'w-20')} />
  );
  if (!isHydrated || me.isPending) return waiting;
  if (user) {
    return (
      <Suspense fallback={waiting}>
        <AccountMenu user={user} inMenu={inMenu} />
      </Suspense>
    );
  }
  return (
    <>
      <Button asChild variant="onBrand" className={quiet}>
        <AppLink {...linkTo('login')}>{t('nav.login')}</AppLink>
      </Button>
      <Button asChild variant="light" className={inMenu ? undefined : 'me-4 ms-2'}>
        <AppLink {...linkTo('signup')}>{t('nav.signup')}</AppLink>
      </Button>
    </>
  );
}
