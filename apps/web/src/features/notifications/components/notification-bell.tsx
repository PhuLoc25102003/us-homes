'use client';

import type { Notification } from '@homes/shared';
import {
  BadgeDollarSign,
  Bell,
  CalendarCheck,
  CalendarDays,
  CalendarX,
  House,
  Mail,
  Tag,
  ThumbsUp,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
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
import { useMarkSeen, useNotifications } from '../hooks';

const MAX_SHOWN = 9;

const ICON: Record<Notification['kind'], LucideIcon> = {
  price_cut: Tag,
  home_status: House,
  open_house: CalendarDays,
  new_client: Mail,
  visit_reply: CalendarCheck,
  homes_answered: ThumbsUp,
  seller_request: BadgeDollarSign,
};

function pathOf(item: Notification): string {
  switch (item.kind) {
    case 'price_cut':
    case 'home_status':
    case 'open_house':
      return routes.listing(item.home);
    case 'seller_request':
      return routes.inboxSellers;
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
      case 'new_client':
        return t('notifications.newClient', { address: item.home.addressLine });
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

function Row({ item, onOpen }: { item: Notification; onOpen: () => void }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const sentence = useSentence();
  const Icon = item.kind === 'visit_reply' && !item.accepted ? CalendarX : ICON[item.kind];
  return (
    <li className="border-t border-border first:border-t-0">
      <AppLink
        href={toPath(pathOf(item))}
        onClick={onOpen}
        className="flex min-h-11 items-start gap-3 px-4 py-3 -outline-offset-3 transition-colors hover:bg-surface-muted"
      >
        <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
        <span className="min-w-0 flex-1">
          <span className={cn('block break-words', item.isNew && 'font-semibold')}>
            {sentence(item)}
          </span>
          <LocalTime value={item.at} className="text-small text-text-muted" />
        </span>
        {item.isNew ? (
          <span className="mt-2 size-2 shrink-0 rounded-full bg-primary">
            <span className="sr-only">{t('notifications.isNew')}</span>
          </span>
        ) : null}
      </AppLink>
    </li>
  );
}

/** Chuông trên header của người đã đăng nhập. Mở ra là coi như đã xem. */
export function NotificationBell() {
  const { t } = useTranslation();
  const news = useNotifications();
  const markSeen = useMarkSeen();
  const [isOpen, setIsOpen] = useState(false);
  /** Số trên chuông về 0 ngay khi mở, còn chấm "mới" trong danh sách thì giữ để biết dòng nào mới. */
  const [seenUpTo, setSeenUpTo] = useState('');
  const count = (news.data ?? []).filter(({ isNew, at }) => isNew && at > seenUpTo).length;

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
    body = (
      <ul>
        {news.data.map((item) => (
          <Row key={`${item.kind}-${item.id}`} item={item} onOpen={() => setIsOpen(false)} />
        ))}
      </ul>
    );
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
        className="z-40 max-h-[min(32rem,var(--radix-popover-content-available-height))] w-96 p-0"
      >
        <h2 className="sticky top-0 z-10 border-b border-border bg-surface px-4 py-3 font-semibold">
          {t('notifications.title')}
        </h2>
        {body}
      </PopoverContent>
    </Popover>
  );
}
