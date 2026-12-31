'use client';

import type { Notification } from '@homes/shared';
import {
  BadgeDollarSign,
  Bell,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  CheckCheck,
  House,
  Mail,
  MessageSquareReply,
  Tag,
  ThumbsUp,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { ChipFilter } from '@/components/common/link-filter';
import { LocalTime } from '@/components/common/local-time';
import { LoadingState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVisit } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { useMarkRead, useMarkSeen, useNotifications } from '../hooks';

const MAX_SHOWN = 9;

type Group = 'homes' | 'messages' | 'clients';

/** Hình, và việc này thuộc nhóm nào: nhà đã lưu, tin mình đã gửi, hay khách của nhân viên. */
const KINDS: Record<Notification['kind'], { icon: LucideIcon; group: Group }> = {
  price_cut: { icon: Tag, group: 'homes' },
  home_status: { icon: House, group: 'homes' },
  open_house: { icon: CalendarDays, group: 'homes' },
  agent_reply: { icon: MessageSquareReply, group: 'messages' },
  homes_sent: { icon: House, group: 'messages' },
  seller_reply: { icon: MessageSquareReply, group: 'messages' },
  new_client: { icon: Mail, group: 'clients' },
  client_reply: { icon: MessageSquareReply, group: 'clients' },
  visit_reply: { icon: CalendarCheck, group: 'clients' },
  homes_answered: { icon: ThumbsUp, group: 'clients' },
  seller_request: { icon: BadgeDollarSign, group: 'clients' },
  seller_message: { icon: MessageSquareReply, group: 'clients' },
};
const GROUPS: Group[] = ['homes', 'messages', 'clients'];

type Filter = 'all' | 'unread' | Group;
const passes = (filter: Filter) => (item: Notification) =>
  filter === 'all' || (filter === 'unread' ? !item.isRead : KINDS[item.kind].group === filter);

function pathOf(item: Notification): string {
  switch (item.kind) {
    case 'price_cut':
    case 'home_status':
    case 'open_house':
      return routes.listing(item.home);
    case 'agent_reply':
    case 'homes_sent':
      return routes.sentMessage(item.leadId);
    case 'seller_reply':
      return routes.sale(item.requestId);
    case 'seller_request':
    case 'seller_message':
      return routes.inboxSeller(item.requestId);
    default:
      return routes.client(item.leadId);
  }
}

/** Câu của một việc. Địa chỉ nhà là thông tin công khai; tên khách không có ở đây. */
function useSentence() {
  const { t } = useTranslation();
  const locale = useLocale();
  return (item: Notification): string => {
    switch (item.kind) {
      case 'price_cut':
        return t('notifications.priceCut', {
          address: item.home.addressLine,
          cut: formatUsd(item.cutUsd),
          price: formatUsd(item.priceUsd),
        });
      case 'home_status':
        return t('notifications.homeStatus', {
          address: item.home.addressLine,
          status: t(`listing.status.${item.status}`),
        });
      case 'open_house':
        return t('notifications.openHouse', {
          address: item.home.addressLine,
          date: formatVisit(item, locale),
        });
      case 'agent_reply':
        return t('notifications.agentReply', { address: item.home.addressLine });
      case 'homes_sent':
        return t('notifications.homesSent', { count: item.count });
      case 'seller_reply':
        return t('notifications.sellerReply', { address: item.address });
      case 'seller_message':
        return t('notifications.sellerMessage');
      case 'new_client':
        return t('notifications.newClient', { address: item.home.addressLine });
      case 'client_reply':
        return t('notifications.clientReply', { address: item.home.addressLine });
      case 'visit_reply':
        return t(item.accepted ? 'notifications.visitAccepted' : 'notifications.visitDeclined', {
          address: item.home.addressLine,
        });
      case 'homes_answered':
        return t('notifications.homesAnswered');
      case 'seller_request':
        return t('notifications.sellerRequest');
    }
  };
}

function Row({ item, onOpen }: { item: Notification; onOpen: (item: Notification) => void }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const sentence = useSentence();
  const { icon, group } = KINDS[item.kind];
  const Icon = item.kind === 'visit_reply' && !item.accepted ? CalendarX : icon;
  return (
    <li className="border-t border-border first:border-t-0">
      <AppLink
        href={toPath(pathOf(item))}
        onClick={() => onOpen(item)}
        className={cn(
          'flex min-h-11 items-start gap-3 px-4 py-3 -outline-offset-3 transition-colors hover:bg-surface-muted',
          item.isRead && 'text-text-muted',
        )}
      >
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            item.isRead ? 'bg-surface-muted' : 'bg-primary-soft text-primary',
          )}
        >
          <Icon aria-hidden className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap justify-between gap-x-3 text-small text-text-muted">
            {t(`notifications.groups.${group}`)}
            <LocalTime value={item.at} />
          </span>
          <span className={cn('block break-words', !item.isRead && 'font-semibold')}>
            {sentence(item)}
          </span>
        </span>
        {item.isRead ? null : (
          <span className="mt-2 size-2 shrink-0 rounded-full bg-primary">
            <span className="sr-only">{t('notifications.unread')}</span>
          </span>
        )}
      </AppLink>
    </li>
  );
}

function NewsList({ news, onOpen }: { news: Notification[]; onOpen: () => void }) {
  const { t } = useTranslation();
  const markRead = useMarkRead();
  const [filter, setFilter] = useState<Filter>('all');
  const unread = news.filter(({ isRead }) => !isRead);
  // Người mua chỉ có một nhóm, lọc theo nhóm khi đó không lọc được gì.
  const groups = GROUPS.filter((group) => news.some(passes(group)));
  const shown = news.filter(passes(filter));
  const open = (item: Notification) => {
    if (!item.isRead) markRead.mutate([item.key]);
    onOpen();
  };
  return (
    <>
      <div className="flex flex-col items-start gap-1 border-b border-border px-4 pt-3 pb-1">
        <ChipFilter<Filter>
          label={t('notifications.filter')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('notifications.all') },
            { value: 'unread', label: t('notifications.unread'), count: unread.length },
            ...(groups.length > 1
              ? groups.map((group) => ({ value: group, label: t(`notifications.groups.${group}`) }))
              : []),
          ]}
        />
        <Button
          variant="ghost"
          className="-mx-3 px-3 text-small"
          disabled={unread.length === 0}
          onClick={() => markRead.mutate(unread.map(({ key }) => key))}
        >
          <CheckCheck aria-hidden className="size-4" />
          {t('notifications.readAll')}
        </Button>
      </div>
      {shown.length === 0 ? (
        <p className="p-4 text-text-muted">{t('notifications.allRead')}</p>
      ) : (
        <ul>
          {shown.map((item) => (
            <Row key={item.key} item={item} onOpen={open} />
          ))}
        </ul>
      )}
    </>
  );
}

/** Chuông trên header của người đã đăng nhập. Mở ra thì số trên chuông về 0, còn từng việc phải bấm mới là đã đọc. */
export default function NotificationBellInner() {
  const { t } = useTranslation();
  const news = useNotifications();
  const markSeen = useMarkSeen();
  const [isOpen, setIsOpen] = useState(false);
  const [seenUpTo, setSeenUpTo] = useState('');
  const count = (news.data ?? []).filter(
    ({ isNew, isRead, at }) => isNew && !isRead && at > seenUpTo,
  ).length;

  const toggle = (open: boolean) => {
    setIsOpen(open);
    const latest = news.data?.[0];
    if (!open || !latest || count === 0) return;
    setSeenUpTo(latest.at);
    markSeen.mutate(latest.at);
  };

  let body;
  if (news.isPending) {
    body = (
      <LoadingState label={t('states.loading')}>
        <div className="flex flex-col gap-3 p-4">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      </LoadingState>
    );
  } else if (!news.data) {
    body = (
      <div className="p-4">
        <AccountError error={news.error} onRetry={() => void news.refetch()} />
      </div>
    );
  } else if (news.data.length === 0) {
    body = (
      <div className="p-4">
        <p className="font-medium">{t('notifications.emptyTitle')}</p>
        <p className="mt-1 text-text-muted">{t('notifications.emptyHint')}</p>
      </div>
    );
  } else {
    body = <NewsList news={news.data} onOpen={() => setIsOpen(false)} />;
  }

  return (
    <Popover open={isOpen} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button variant="onBrand" size="icon" className="relative">
          <Bell aria-hidden className="size-5" />
          <span className="sr-only">
            {t('notifications.title')}
            {count > 0 ? `, ${t('notifications.newCount', { count })}` : null}
          </span>
          {count > 0 ? (
            <span
              aria-hidden
              className="absolute top-0.5 end-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-highlight px-1 text-tiny font-semibold text-highlight-fg"
            >
              {count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t('notifications.title')}
        className="z-40 max-h-[min(32rem,var(--radix-popover-content-available-height))] w-108 scrollbar-gutter-stable p-0"
      >
        <h2 className="sticky top-0 z-10 border-b border-border bg-surface px-4 py-3 font-semibold">
          {t('notifications.title')}
        </h2>
        {body}
      </PopoverContent>
    </Popover>
  );
}
