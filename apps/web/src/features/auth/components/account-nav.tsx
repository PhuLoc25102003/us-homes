'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { TabNav } from '@/components/common/tab-nav';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useMe } from '../hooks';
import { isAgent, isStaff } from '../queries';

/** Menu của khu tài khoản. Người mua chỉ có một trang nên không cần. */
export function AccountNav() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const { data: user } = useMe();
  if (!user || !isStaff(user)) return null;
  const links = [
    { href: toPath(routes.manageHomes), label: t('account.homes') },
    ...(isAgent(user)
      ? [
          { href: toPath(routes.inbox), label: t('account.inbox') },
          { href: toPath(routes.profile), label: t('account.profile') },
        ]
      : []),
    { href: toPath(routes.savedHomes), label: t('nav.saved') },
  ];
  return (
    <TabNav
      label={t('account.nav')}
      tabs={links.map((link) => ({ ...link, isCurrent: pathname.startsWith(link.href) }))}
    />
  );
}
