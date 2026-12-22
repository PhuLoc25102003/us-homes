'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useLogout, useMe } from '../hooks';

export function AuthNav() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const me = useMe();
  const logout = useLogout();

  if (me.isPending) return <span className="min-h-11 w-20" aria-hidden />;
  if (me.data) {
    return (
      <>
        <Button asChild variant="ghost">
          <Link href={toPath(routes.savedHomes)}>{t('nav.saved')}</Link>
        </Button>
        <Button variant="ghost" loading={logout.isPending} onClick={() => logout.mutate()}>
          {t('nav.logout')}
        </Button>
      </>
    );
  }
  return (
    <Button asChild variant="secondary">
      <Link href={toPath(routes.login)}>{t('nav.login')}</Link>
    </Button>
  );
}
