'use client';

import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogout, useMe } from '../hooks';

export function AuthNav() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const me = useMe();
  const logout = useLogout();

  if (me.isPending) return <Skeleton className="h-11 w-20 bg-brand-fg/10" />;
  if (me.data) {
    return (
      <>
        <Button asChild variant="onBrand">
          <AppLink href={toPath(routes.savedHomes)}>{t('nav.saved')}</AppLink>
        </Button>
        <Button variant="onBrand" loading={logout.isPending} onClick={() => logout.mutate()}>
          {t('nav.logout')}
        </Button>
      </>
    );
  }
  return (
    <Button asChild variant="onBrand">
      <AppLink href={toPath(routes.login)}>{t('nav.login')}</AppLink>
    </Button>
  );
}
