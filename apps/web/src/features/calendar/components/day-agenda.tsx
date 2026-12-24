'use client';

import type { CalendarItem } from '@homes/shared';
import {
  CalendarOff,
  DoorOpen,
  KeyRound,
  PhoneCall,
  StickyNote,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AccountError } from '@/components/common/account-error';
import { AppLink } from '@/components/common/app-link';
import { FRAME, LIST_ROW } from '@/components/common/frame';
import { MessageListSkeleton } from '@/components/common/message-list';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { formatClock, formatTime } from '@/lib/format-day';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useCalendar, useRemoveNote } from '../hooks';

const ICONS: Record<CalendarItem['kind'], LucideIcon> = {
  visit: KeyRound,
  openHouse: DoorOpen,
  callBack: PhoneCall,
  sellerCallBack: PhoneCall,
  timeOff: CalendarOff,
  note: StickyNote,
};

/** Trang để làm tiếp việc này, nếu có. */
function pathOf({ kind, leadId, listingId }: CalendarItem): string | null {
  if (leadId) return routes.client(leadId);
  if (listingId) return routes.editHome(listingId);
  return kind === 'sellerCallBack' ? routes.inboxSellers : null;
}

function RemoveNote({ id, title }: Pick<CalendarItem, 'id' | 'title'>) {
  const { t } = useTranslation();
  const remove = useRemoveNote();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="shrink-0"
      loading={remove.isPending}
      aria-label={t('calendar.removeNote', { text: title })}
      onClick={() =>
        remove.mutate(id, { onError: () => toast.error(t('calendar.removeNoteFailed')) })
      }
    >
      <Trash2 aria-hidden className="size-5" />
    </Button>
  );
}

function AgendaItem({ item, showAgent }: { item: CalendarItem; showAgent: boolean }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const toPath = useLocalePath();
  const { kind, title, address, time, part, startsAt, endsAt, timeZone, reply, agentName } = item;
  const Icon = ICONS[kind];
  const path = pathOf(item);
  const clock = (instant: string | null) =>
    instant && timeZone ? formatClock(instant, timeZone, locale) : null;
  const when =
    clock(startsAt) ??
    (time ? formatTime(time, locale) : null) ??
    t(part ? `tour.parts.${part}` : 'calendar.allDay');
  const details = [
    address,
    endsAt ? t('calendar.until', { time: clock(endsAt) }) : null,
    showAgent && kind !== 'timeOff' ? agentName : null,
  ].filter(Boolean);
  return (
    <li className={cn(LIST_ROW, 'flex items-start gap-x-4 gap-y-1 py-4 max-sm:flex-wrap')}>
      <p className="font-medium max-sm:w-full sm:w-28 sm:shrink-0">{when}</p>
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-small text-text-muted">{t(`calendar.kinds.${kind}`)}</p>
        {path ? (
          <AppLink
            href={toPath(path)}
            className="inline-flex min-h-11 items-center font-medium break-words underline underline-offset-4"
          >
            {title}
          </AppLink>
        ) : (
          <p dir="auto" className="font-medium break-words whitespace-pre-line">
            {title}
          </p>
        )}
        {details.map((detail) => (
          <p key={detail} className="text-small break-words text-text-muted">
            {detail}
          </p>
        ))}
        {reply ? (
          <p
            className={cn(
              'text-small text-text-muted',
              reply === 'accepted' && 'text-primary',
              reply === 'declined' && 'text-danger',
            )}
          >
            {t(`visitTime.reply.${reply}`)}
          </p>
        ) : null}
      </div>
      {kind === 'note' ? <RemoveNote id={item.id} title={title} /> : null}
    </li>
  );
}

interface Props {
  day: string;
  today: string;
  agentId: string | undefined;
  /** Quản lý xem việc của cả công ty, nên cần biết việc của ai. */
  showAgent: boolean;
}

/** Mọi việc trong một ngày: việc cả ngày trước, rồi theo giờ. */
export function DayAgenda({ day, today, agentId, showAgent }: Props) {
  const { t } = useTranslation();
  const calendar = useCalendar({ day, today, agentId });
  if (calendar.isPending) return <MessageListSkeleton label={t('calendar.loading')} />;
  if (calendar.isError) {
    return <AccountError error={calendar.error} onRetry={() => void calendar.refetch()} />;
  }
  const { items, isCut } = calendar.data;
  if (items.length === 0) {
    return <EmptyState title={t('calendar.emptyTitle')} description={t('calendar.emptyHint')} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className={FRAME}>
        {items.map((item) => (
          <AgendaItem key={`${item.kind}-${item.id}`} item={item} showAgent={showAgent} />
        ))}
      </ul>
      {isCut ? <p className="text-small text-text-muted">{t('calendar.cut')}</p> : null}
    </div>
  );
}
