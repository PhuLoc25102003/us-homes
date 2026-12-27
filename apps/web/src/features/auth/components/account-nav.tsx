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
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { TabNav } from '@/components/common/tab-nav';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip } from '@/components/ui/tooltip';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useMe } from '../hooks';
import { readNavMini, rememberNavMini } from '../nav-size';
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
const SLOT = 'flex h-16 w-full flex-col items-center gap-1.5 px-1 pt-3 text-tiny transition-colors';

const SLIDE = { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)' };

/**
 * Trượt phần nội dung từ chỗ cũ sang chỗ mới sau khi cột menu đổi cỡ. Chỉ dùng `transform`: cả trang xếp lại
 * đúng một lần. Đổi dần bề ngang thì bảng và biểu đồ phải vẽ lại ở từng khung hình, rất giật.
 */
function slideWork(resize: () => void) {
  const work = document.querySelector('[data-work-area]');
  const edge = () => {
    if (!work) return 0;
    const { left, right } = work.getBoundingClientRect();
    return getComputedStyle(work).direction === 'rtl' ? right : left;
  };
  const before = edge();
  resize();
  if (!work || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  work.animate({ transform: [`translateX(${before - edge()}px)`, 'none'] }, SLIDE);
}

/** Chữ trong cột bên mờ đi khi cột thu lại. Bề ngang cố định nên chữ không xuống dòng giữa chừng. */
const FADE = 'transition-opacity duration-200';

/** Tên của nút trong cột thu gọn, hiện về phía nội dung trang. */
function SideTooltip({
  label,
  isOff,
  children,
}: {
  label: string;
  isOff?: boolean;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  return (
    <Tooltip label={label} side={i18n.dir() === 'rtl' ? 'left' : 'right'} isOff={isOff}>
      {children}
    </Tooltip>
  );
}

const rowColor = (isCurrent: boolean) =>
  isCurrent
    ? 'bg-primary-soft font-medium text-primary'
    : 'text-text-muted hover:bg-surface-muted hover:text-text';

/** Một dòng trong bảng "Thêm" của màn hẹp. */
function RowLink({ href, label, Icon, isCurrent, badge }: Item) {
  return (
    <AppLink
      href={href}
      aria-current={isCurrent ? 'page' : undefined}
      className={cn(ROW, rowColor(isCurrent))}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      {label}
      {badge ? <span className="ms-auto">{badge}</span> : null}
    </AppLink>
  );
}

/**
 * Một dòng trong cột bên. `isMini`: cột đang thu gọn, chỉ còn hình, tên hiện khi rê chuột hay focus. Hình
 * đứng yên một chỗ ở cả hai cỡ, chỉ phần tên bị mép cột che đi.
 */
function SideLink({ href, label, Icon, isCurrent, badge, isMini }: Item & { isMini: boolean }) {
  return (
    <SideTooltip label={label} isOff={!isMini}>
      <AppLink
        href={href}
        aria-current={isCurrent ? 'page' : undefined}
        className={cn(ROW, 'relative overflow-hidden', isMini && 'w-11', rowColor(isCurrent))}
      >
        <Icon aria-hidden className="size-5 shrink-0" />
        <span className={cn('shrink-0', FADE, badge ? 'w-28' : 'w-39', isMini && 'opacity-0')}>
          {label}
        </span>
        {badge ? (
          <span
            className={cn('absolute', isMini ? 'end-0.5 top-0' : 'end-3 top-1/2 -translate-y-1/2')}
          >
            {badge}
          </span>
        ) : null}
      </AppLink>
    </SideTooltip>
  );
}

/**
 * Mép trên của thanh dưới đáy: khe lõm ở giữa là cung tròn bán kính 34 px cùng tâm với nút 52 px, nên khe hở
 * quanh nút đều 8 px. Hình rộng 2400 px để trượt tới đâu cũng phủ hết màn hình.
 */
const NOTCH_EDGE = 'M0 1H1148C1158 1 1167 2 1169 7A34 34 0 0 0 1231 7C1233 2 1242 1 1252 1H2400';

const NOTCH_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="400"><path d="${NOTCH_EDGE}V400H0Z"/></svg>`,
)}")`;

const NOTCH_SLIDE =
  'translate-x-(--notch-x) transition-transform duration-450 ease-liquid motion-reduce:transition-none';

/**
 * Nền kính của thanh, và nút tròn nổi trong khe lõm. Đổi trang thì nút, hình trong nút và khe cùng trượt sang.
 * Tấm kính giữ đúng bề ngang màn hình, chỉ mặt nạ trượt: phần tử quá rộng thì trình duyệt bỏ làm mờ nền.
 */
function NotchedBar({
  index,
  count,
  Icon,
  badge,
}: {
  index: number;
  count: number;
  Icon: LucideIcon;
  badge?: ReactNode;
}) {
  const { i18n } = useTranslation();
  if (index < 0) return <div className="glass-bar absolute inset-0 border-t border-border" />;
  const fromCenter = ((index + 0.5) / count - 0.5) * (i18n.dir() === 'rtl' ? -1 : 1);
  const style = {
    // Các ô chia đều bề ngang của thanh, tối đa 36rem như `max-w-xl` ở danh sách.
    '--notch-x': `calc(${fromCenter} * min(100cqw, 36rem))`,
    '--notch-mask': NOTCH_MASK,
  } as CSSProperties;
  return (
    <div aria-hidden className="pointer-events-none" style={style}>
      {/* Lấn xuống 1 px: màn hình có tỉ lệ điểm ảnh lẻ hở một vệt ở đáy. */}
      <div className="absolute inset-0 -bottom-px overflow-hidden">
        <div className="glass-bar glass-bar-notch absolute inset-0" />
        <svg
          className={cn(
            'absolute top-0 left-[calc(50%-1200px)] h-16 w-[2400px] max-w-none fill-none stroke-border-strong/50',
            NOTCH_SLIDE,
          )}
        >
          <path d={NOTCH_EDGE} />
        </svg>
      </div>
      <div
        className={cn(
          'absolute -top-8.5 left-[calc(50%-1.625rem)] grid size-13 place-items-center rounded-full bg-primary text-primary-fg shadow-md',
          NOTCH_SLIDE,
        )}
      >
        <Icon className="size-6" />
        {/* Số cùng màu với nút: đẩy ra mép và viền theo nền để không chìm vào nhau. */}
        {badge ? (
          <span className="absolute -top-0.5 start-8.5 flex rounded-full ring-2 ring-surface">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Hình của mục đang mở nằm trong nút tròn nên ở đây chỉ giữ chỗ. Số tin vẫn đọc được bằng trình đọc màn hình. */
function SlotContent({
  Icon,
  label,
  isCurrent,
  badge,
}: Pick<Item, 'Icon' | 'isCurrent' | 'label' | 'badge'>) {
  return (
    <>
      <span className={cn('relative', isCurrent && 'opacity-0')}>
        <Icon aria-hidden className="size-6" />
        {badge ? <span className="absolute -top-2 start-3.5">{badge}</span> : null}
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
  const index = isRestCurrent ? shown.length : shown.findIndex((item) => item.isCurrent);
  return (
    <nav
      data-bottom-nav
      aria-label={t('account.nav')}
      className="@container fixed inset-x-0 bottom-0 z-10 lg:hidden print:hidden"
    >
      <NotchedBar
        index={index}
        count={shown.length + (rest.length > 0 ? 1 : 0)}
        Icon={shown[index]?.Icon ?? Ellipsis}
        badge={shown[index]?.badge}
      />
      <ul className="relative mx-auto flex max-w-xl pb-[env(safe-area-inset-bottom)]">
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
                // Nút tròn nhô lên khỏi thanh khi đang ở một trang trong bảng này.
                sideOffset={isRestCurrent ? 40 : 8}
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
 * đáy. Cột bên trái thu gọn được thành một dải hình, để bảng và hộp thư rộng hơn.
 */
export function AccountNav({
  inboxBadge,
  isMiniAtFirst,
}: {
  inboxBadge: ReactNode;
  /** Lựa chọn server đọc từ cookie. */
  isMiniAtFirst: boolean;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const pathname = usePathname();
  const { data: user } = useMe();
  const id = useId();
  // Rời khu này rồi quay lại thì layout có thể lấy từ cache, nên ở trình duyệt đọc thẳng cookie.
  const [isMini, setIsMini] = useState(() =>
    typeof document === 'undefined' ? isMiniAtFirst : readNavMini(),
  );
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
      ? [item(routes.staff, t('brokerage.title'), t('brokerage.title'), Building2)]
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

  const toggle = () => {
    slideWork(() => flushSync(() => setIsMini(!isMini)));
    rememberNavMini(!isMini);
  };
  const toggleLabel = t(isMini ? 'account.openMenu' : 'account.closeMenu');
  const ToggleIcon = isMini ? PanelLeftOpen : PanelLeftClose;

  return (
    <>
      <div data-side-nav className={cn('hidden lg:block print:hidden', isMini ? 'w-17' : 'w-60')}>
        {/* Luôn rộng 15rem, nằm dưới phần nội dung. Thu gọn là nội dung trượt đè lên phần tên. */}
        <div className="h-full w-60 bg-surface">
          {/* Header của khu này cao 61 px. Màn thấp thì menu tự cuộn, không bị cắt mục cuối. */}
          <div className="sticky top-15.25 flex max-h-[calc(100dvh-3.8125rem)] flex-col gap-5 overflow-x-hidden overflow-y-auto quiet-scrollbar px-3 py-5">
            {/* Tên vẫn giữ chỗ khi ẩn, để các hình bên dưới không nhảy lên xuống. */}
            <div className="relative min-h-11 shrink-0">
              <div
                className={cn(
                  'flex min-h-11 w-40 flex-col justify-center ps-3 transition-[opacity,visibility] duration-200',
                  isMini && 'invisible opacity-0',
                )}
              >
                <p title={user.displayName} className="truncate leading-snug font-semibold">
                  {user.displayName}
                </p>
                <p className="text-small text-text-muted">{t(`staff.roles.${user.role}`)}</p>
              </div>
              <SideTooltip label={toggleLabel}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={toggleLabel}
                  aria-expanded={!isMini}
                  aria-controls={id}
                  onClick={toggle}
                  className={cn('absolute top-0 text-text-muted', isMini ? 'start-0' : 'end-0')}
                >
                  <ToggleIcon aria-hidden className="size-5 rtl:-scale-x-100" />
                </Button>
              </SideTooltip>
            </div>
            <nav id={id} aria-label={t('account.nav')} className="flex flex-col gap-6">
              {groups.map(({ title, items }) => (
                <div key={title}>
                  <p
                    className={cn(
                      'mb-1 px-3 text-small whitespace-nowrap text-text-muted',
                      FADE,
                      isMini && 'opacity-0',
                    )}
                  >
                    {title}
                  </p>
                  <ul className="flex flex-col gap-1">
                    {items.map((link) => (
                      <li key={link.href}>
                        <SideLink {...link} isMini={isMini} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
        </div>
      </div>
      <BottomBar items={[...work, ...personal]} />
    </>
  );
}
