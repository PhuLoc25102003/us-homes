'use client';

import type { CalendarDay } from '@homes/shared';
import { parseAsString, useQueryState } from 'nuqs';
import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { MessageListSkeleton } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { dateOfDay, dayOfDate, FORMAT_LOCALE, formatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn, localDay } from '@/lib/utils';
import { useCalendarDays, useLiveCalendar } from '../hooks';
import { AddNote } from './add-note';
import { DayAgenda } from './day-agenda';
import { KINDS } from './kinds';
import { MonthGrid } from './month-grid';
import { MonthList } from './month-list';

/** Gọi lại người mua và chủ nhà cùng một hình nên chung một chú thích. */
const LEGEND = [
  { kind: 'visit', label: 'calendar.kinds.visit' },
  { kind: 'openHouse', label: 'calendar.kinds.openHouse' },
  { kind: 'callBack', label: 'calendar.callBack' },
  { kind: 'note', label: 'calendar.kinds.note' },
  { kind: 'timeOff', label: 'calendar.kinds.timeOff' },
] as const;

const subscribe = () => () => {};
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value: string | null): value is string =>
  value !== null && ISO_DAY.test(value) && !Number.isNaN(Date.parse(value));

interface Props {
  agentId: string | undefined;
  isManager: boolean;
}

/** Server không biết hôm nay là ngày nào ở chỗ người xem, nên lịch chỉ dựng ở trình duyệt. */
export function Calendar(props: Props) {
  const { t } = useTranslation();
  const today = useSyncExternalStore(
    subscribe,
    () => localDay(0),
    () => null,
  );
  if (!today) return <MessageListSkeleton label={t('calendar.loading')} />;
  return <MonthAndDay {...props} today={today} />;
}

const NO_DAYS: CalendarDay[] = [];
/** Ô đầu và ô cuối của trang lịch chứa tháng `month`. Tuần bắt đầu từ Chủ nhật như lịch ở Mỹ.
 * Chỉ gồm các tuần có ngày trong tháng. */
function gridOf(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const from = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 6 - last.getDay());
  return { from: dayOfDate(from), to: dayOfDate(to) };
}

function MonthAndDay({ agentId, isManager, today }: Props & { today: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  // Ngày đang mở nằm trên URL, nên nút Back đóng hộp.
  const [picked, setPicked] = useQueryState('day', parseAsString);
  const day = isDay(picked) ? picked : null;
  const [month, setMonth] = useState(() => dateOfDay(day ?? today));
  useLiveCalendar();
  const calendar = useCalendarDays({ ...gridOf(month), today, agentId });
  const days = calendar.data ?? NO_DAYS;
  const monthKey = dayOfDate(month).slice(0, 7);
  const pick = (next: string) => void setPicked(next, { history: 'push' });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-small text-text-muted max-sm:grid max-sm:w-full max-sm:grid-cols-5 max-sm:gap-x-1 max-sm:text-center max-sm:text-tiny">
          {LEGEND.map(({ kind, label }) => {
            const { icon: Icon, chip } = KINDS[kind];
            return (
              <li key={kind} className="flex items-center gap-2 max-sm:flex-col max-sm:gap-1">
                <span className={cn('grid size-6 place-items-center rounded-sm', chip)}>
                  <Icon aria-hidden className="size-3.5" />
                </span>
                {t(label)}
              </li>
            );
          })}
        </ul>
        {monthKey === today.slice(0, 7) ? null : (
          <Button
            variant="secondary"
            className="max-sm:w-full"
            onClick={() => setMonth(dateOfDay(today))}
          >
            {t('calendar.today')}
          </Button>
        )}
      </div>
      {calendar.isError ? (
        <AccountError error={calendar.error} onRetry={() => void calendar.refetch()} />
      ) : null}
      <MonthGrid
        days={new Map(days.map((item) => [item.day, item]))}
        today={today}
        month={month}
        isLoading={calendar.isFetching}
        onMonth={setMonth}
        onPick={pick}
      />
      {calendar.isSuccess ? (
        <div className="md:hidden">
          <MonthList days={days.filter((item) => item.day.startsWith(monthKey))} onPick={pick} />
        </div>
      ) : null}
      <Dialog open={day !== null} onOpenChange={(isOpen) => !isOpen && void setPicked(null)}>
        <DialogContent
          className="max-w-2xl"
          aria-describedby={undefined}
          // Mở ra để xem, nên không đặt con trỏ vào ô ghi chú: điện thoại sẽ bật bàn phím.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
          }}
        >
          {day ? (
            <div className="flex flex-col gap-6">
              <DialogTitle className="pe-8 font-display text-h1 font-light first-letter:uppercase">
                {formatDay(day, FORMAT_LOCALE[locale])}
              </DialogTitle>
              <DayAgenda {...{ day, today, agentId }} showAgent={isManager} />
              <AddNote key={day} day={day} />
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
