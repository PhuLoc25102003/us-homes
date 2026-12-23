'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { useAuthPrompt, type AuthMode } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useMe } from '../hooks';
import { rememberAccount } from '../remembered-accounts';
import { AccountMenu } from './account-menu';

const subscribe = () => () => {};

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

  /** Vẫn là link thật: mở tab mới hay chưa có JS thì tới trang đăng nhập. */
  const openDialog = (mode: AuthMode) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Menu điện thoại nằm trên mọi thứ khác, kể cả hộp đăng nhập.
    event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
    setPrompt({ mode });
  };

  // Hai trang này đã có đúng hai link đó, cỡ rất lớn.
  if (isEntry && !user) return null;
  if (!isHydrated || me.isPending)
    return <Skeleton className={cn('h-11 bg-brand-fg/10', inMenu ? 'col-span-2' : 'w-20')} />;
  if (user) return <AccountMenu user={user} inMenu={inMenu} />;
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
