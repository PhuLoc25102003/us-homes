'use client';

import {
  Building2,
  CalendarDays,
  CircleUser,
  Ellipsis,
  HandCoins,
  Heart,
  History,
  House,
  IdCard,
  LayoutDashboard,
  Mail,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { TabNav } from '@/components/common/tab-nav';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useMe } from '../hooks';
import { isAgent, isManager, isSiteSupport, isStaff } from '../queries';

interface Item {
  href: string;
  /** Tên đầy đủ ở cột bên. */
  label: string;
  /** Tên một từ ở thanh dưới đáy. */
  short: string;
  Icon: LucideIcon;
  isCurrent: boolean;
  badge?: ReactNode;
}

/** Số ô vừa một màn hình 360 px. */
const BAR_SLOTS = 5;

const ROW = 'flex min-h-11 items-center gap-3 rounded-md px-3 transition-colors';
const SLOT =
  'flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-tiny transition-colors';

function RowLink({ href, label, Icon, isCurrent, badge }: Item) {
  return (
    <AppLink
      href={href}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(
        ROW,
        isCurrent
          ? 'bg-primary-soft font-medium text-primary'
          : 'text-text-muted hover:bg-surface-muted hover:text-text',
      )}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      {label}
      {badge ? <span className="ms-auto">{badge}</span> : null}
    </AppLink>
  );
}

function SlotContent({
  Icon,
  label,
  isCurrent,
  badge,
}: Pick<Item, 'Icon' | 'isCurrent' | 'label' | 'badge'>) {
  return (
    <>
      <span className={cn('relative rounded-full px-4 py-1', isCurrent && 'bg-primary-soft')}>
        <Icon aria-hidden className="size-5" />
        {badge ? <span className="absolute -top-1 start-7">{badge}</span> : null}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </>
  );
}

const slotColor = (isCurrent: boolean) =>
  isCurrent ? 'font-medium text-primary' : 'text-text-muted';

/** Thanh dưới đáy của màn hẹp, trong tầm ngón cái. Nhiều trang quá thì gom phần sau vào "Thêm". */
function BottomBar({ items }: { items: Item[] }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const shown = items.length > BAR_SLOTS ? items.slice(0, BAR_SLOTS - 1) : items;
  const rest = items.slice(shown.length);
  const isRestCurrent = rest.some((item) => item.isCurrent);
  return (
    <nav
      data-bottom-nav
      aria-label={t('account.nav')}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {shown.map(({ href, short, Icon, isCurrent, badge }) => (
          <li key={href} className="min-w-0 flex-1">
            <AppLink
              href={href}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(SLOT, slotColor(isCurrent))}
            >
              <SlotContent Icon={Icon} label={short} isCurrent={isCurrent} badge={badge} />
            </AppLink>
          </li>
        ))}
        {rest.length > 0 ? (
          <li className="min-w-0 flex-1">
            <Popover open={isOpen} onOpenChange={setIsOpen}>
              <PopoverTrigger className={cn(SLOT, slotColor(isRestCurrent))}>
                <SlotContent Icon={Ellipsis} label={t('account.more')} isCurrent={isRestCurrent} />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-64 p-2"
                aria-label={t('account.more')}
                onClick={() => setIsOpen(false)}
              >
                {rest.map((item) => (
                  <RowLink key={item.href} {...item} />
                ))}
              </PopoverContent>
            </Popover>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}

/**
 * Menu của khu tài khoản. Mỗi vai trò chỉ thấy trang mình mở được. Người mua có bốn trang nên màn rộng là
 * một hàng tab; nhân viên có cột bên trái, tách việc của công ty khỏi đồ cá nhân. Màn hẹp đều là thanh dưới
 * đáy.
 */
export function AccountNav({ inboxBadge }: { inboxBadge: ReactNode }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const { data: user } = useMe();
  if (!user) return null;

  const item = (path: string, label: string, short: string, Icon: LucideIcon): Item => {
    const href = toPath(path);
    return { href, label, short, Icon, isCurrent: pathname.startsWith(href) };
  };
  if (!isStaff(user)) {
    const pages = [
      item(routes.savedHomes, t('nav.saved'), t('account.short.saved'), Heart),
      item(routes.sentMessages, t('sent.title'), t('account.short.messages'), Mail),
      item(routes.sales, t('mySale.menu'), t('account.short.selling'), HandCoins),
      item(routes.settings, t('account.settings'), t('account.short.settings'), CircleUser),
    ];
    return (
      <>
        <div className="mb-8 flex max-lg:hidden print:hidden">
          <TabNav label={t('account.nav')} tabs={pages} />
        </div>
        <BottomBar items={pages} />
      </>
    );
  }
  const work = [
    item(routes.overview, t('overview.title'), t('account.short.overview'), LayoutDashboard),
    item(routes.manageHomes, t('account.homes'), t('account.short.homes'), House),
    ...(isAgent(user)
      ? [
          {
            ...item(routes.inbox, t('account.inbox'), t('account.inbox'), Mail),
            badge: inboxBadge,
          },
          item(routes.calendar(), t('calendar.title'), t('calendar.title'), CalendarDays),
          item(routes.profile, t('account.profile'), t('account.short.profile'), IdCard),
        ]
      : []),
    ...(isManager(user)
      ? [
          item(routes.staff, t('account.staff'), t('account.staff'), Users),
          item(routes.brokerage, t('brokerage.title'), t('brokerage.title'), Building2),
        ]
      : []),
    ...(isSiteSupport(user)
      ? [
          item(routes.users, t('account.users'), t('account.users'), Users),
          item(routes.brokerages, t('brokerages.title'), t('brokerages.title'), Building2),
        ]
      : []),
    ...(isManager(user) || isSiteSupport(user)
      ? [item(routes.activity, t('account.activity'), t('account.activity'), History)]
      : []),
  ];
  const personal = [
    item(routes.savedHomes, t('nav.saved'), t('account.short.saved'), Heart),
    item(routes.settings, t('account.settings'), t('account.short.settings'), CircleUser),
  ];
  const groups = [
    { title: t('account.work'), items: work },
    { title: t('account.personal'), items: personal },
  ];

  return (
    <>
      <div data-side-nav className="hidden border-e border-border bg-surface lg:block print:hidden">
        {/* Header cao 76 px. Màn thấp thì menu tự cuộn, không bị cắt mục cuối. */}
        <div className="sticky top-19 flex max-h-[calc(100dvh-4.75rem)] flex-col gap-6 overflow-y-auto px-3 py-8">
          <div className="px-3">
            <p className="font-display text-h2 font-light break-words">{user.displayName}</p>
            <p className="text-small text-text-muted">{t(`staff.roles.${user.role}`)}</p>
          </div>
          <nav aria-label={t('account.nav')} className="flex flex-col gap-6">
            {groups.map(({ title, items }) => (
              <div key={title}>
                <p className="mb-1 px-3 text-small text-text-muted">{title}</p>
                <ul className="flex flex-col gap-1">
                  {items.map((link) => (
                    <li key={link.href}>
                      <RowLink {...link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>
      <BottomBar items={[...work, ...personal]} />
    </>
  );
}
