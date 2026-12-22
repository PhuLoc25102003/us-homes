'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { TabNav } from '@/components/common/tab-nav';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useMe } from '../hooks';
import { isAgent, isManager, isStaff } from '../queries';

/** Menu của khu tài khoản, mỗi vai trò chỉ thấy trang mình mở được. */
export function AccountNav() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const { data: user } = useMe();
  if (!user) return null;
  const links = [
    ...(isStaff(user) ? [{ href: toPath(routes.manageHomes), label: t('account.homes') }] : []),
    ...(isAgent(user)
      ? [
          { href: toPath(routes.inbox), label: t('account.inbox') },
          { href: toPath(routes.profile), label: t('account.profile') },
        ]
      : []),
    ...(isManager(user) ? [{ href: toPath(routes.staff), label: t('account.staff') }] : []),
    { href: toPath(routes.savedHomes), label: t('nav.saved') },
    { href: toPath(routes.settings), label: t('account.settings') },
  ];
  return (
    <TabNav
      label={t('account.nav')}
      tabs={links.map((link) => ({ ...link, isCurrent: pathname.startsWith(link.href) }))}
    />
  );
}
