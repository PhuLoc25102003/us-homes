'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogout, useMe } from '../hooks';
import { isStaff } from '../queries';

export function AuthNav() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const me = useMe();
  const logout = useLogout();
  const isInAccount = usePathname().startsWith(toPath(routes.account));

  const onLogout = () =>
    logout.mutate(undefined, {
      // Tải lại hẳn trang, để dữ liệu khách không còn trên màn hình hay trong bộ nhớ.
      onSuccess: () => {
        if (isInAccount) window.location.assign(toPath(routes.home));
      },
    });

  if (me.isPending) return <Skeleton className="h-11 w-20 bg-brand-fg/10" />;
  if (me.data) {
    const account = isStaff(me.data)
      ? { href: routes.manageHomes, label: t('account.homes') }
      : { href: routes.savedHomes, label: t('nav.saved') };
    return (
      <>
        <Button asChild variant="onBrand">
          <AppLink href={toPath(account.href)}>{account.label}</AppLink>
        </Button>
        <Button variant="onBrand" loading={logout.isPending} onClick={onLogout}>
          {t('nav.logout')}
        </Button>
      </>
    );
  }
  return (
    <>
      <Button asChild variant="onBrand">
        <AppLink href={toPath(routes.login)}>{t('nav.login')}</AppLink>
      </Button>
      <Button asChild variant="highlight" className="mx-4 lg:ml-2">
        <AppLink href={toPath(routes.signup)}>{t('nav.signup')}</AppLink>
      </Button>
    </>
  );
}
