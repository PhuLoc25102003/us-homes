'use client';

import type { CalendarDay } from '@homes/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { createContext, useContext } from 'react';
import { DayButton, DayPicker, type DayButtonProps } from 'react-day-picker';
import { useTranslation } from 'react-i18next';
import { FRAME } from '@/components/common/frame';
import { dateOfDay, dayOfDate, FORMAT_LOCALE, formatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { ItemLine } from './item-line';

/** Ô ngày phải là một component cố định, không thì React dựng lại nút và mất focus. */
const DaysContext = createContext<ReadonlyMap<string, CalendarDay>>(new Map());

/** Ô ngày: số ngày và vài việc đầu tiên. Điện thoại không đủ chỗ nên chỉ có chấm. */
function DayCell({ children, 'aria-label': label, ...props }: DayButtonProps) {
  const { t } = useTranslation();
  const found = useContext(DaysContext).get(dayOfDate(props.day.date));
  const rest = found ? found.count - found.items.length : 0;
  return (
    <DayButton {...props}>
      {/* Không dùng aria-label: nó che mất các việc ghi trong ô với người dùng trình đọc màn hình. */}
      <span className="sr-only">{label}</span>
      <span
        aria-hidden
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full text-small',
          props.modifiers.today && 'bg-primary font-semibold text-primary-fg',
        )}
      >
        {children}
      </span>
      {found ? (
        <>
          <span aria-hidden className="size-1.5 rounded-full bg-primary md:hidden" />
          <span className="flex w-full min-w-0 flex-col gap-1 max-md:hidden">
            {found.items.map((item) => (
              <ItemLine key={`${item.kind}-${item.id}`} item={item} />
            ))}
            {rest > 0 ? (
              <span className="px-1.5 text-start text-tiny font-medium text-text-muted">
                {t('calendar.more', { count: rest })}
              </span>
            ) : null}
          </span>
        </>
      ) : null}
    </DayButton>
  );
}

const Chevron = ({ orientation }: { orientation?: string }) => {
  const Icon = orientation === 'left' ? ChevronLeft : ChevronRight;
  return <Icon aria-hidden className="size-5 rtl:rotate-180" />;
};

const NAV_BUTTON =
  'grid size-11 place-items-center rounded-full transition-colors hover:bg-surface-muted';

interface Props {
  days: ReadonlyMap<string, CalendarDay>;
  today: string;
  month: Date;
  isLoading: boolean;
  onMonth: (month: Date) => void;
  onPick: (day: string) => void;
}

/** Lịch tháng lớn, việc ghi thẳng trong từng ô. Bấm một ngày để xem đủ. */
export function MonthGrid({ days, today, month, isLoading, onMonth, onPick }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const intl = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(FORMAT_LOCALE[locale], options);
  const monthName = intl({ month: 'long', year: 'numeric' });
  const shortWeekday = intl({ weekday: 'short' });
  const longWeekday = intl({ weekday: 'long' });
  const dayNumber = intl({ day: 'numeric' });
  return (
    <DaysContext value={days}>
      <DayPicker
        showOutsideDays
        fixedWeeks
        weekStartsOn={0}
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        className={cn(FRAME, 'transition-opacity', isLoading && 'opacity-60')}
        aria-busy={isLoading}
        month={month}
        onMonthChange={onMonth}
        onDayClick={(date) => onPick(dayOfDate(date))}
        today={dateOfDay(today)}
        components={{ Chevron, DayButton: DayCell }}
        formatters={{
          formatCaption: (date) => monthName.format(date),
          formatWeekdayName: (date) => shortWeekday.format(date),
          // Tiếng Trung và Hàn viết "24日", không vừa ô.
          formatDay: (date) => dayNumber.format(date).replace(/[^\p{Nd}]/gu, ''),
        }}
        labels={{
          labelGrid: (date) => monthName.format(date),
          labelNav: () => t('calendar.months'),
          labelNext: () => t('calendar.nextMonth'),
          labelPrevious: () => t('calendar.previousMonth'),
          labelWeekday: (date) => longWeekday.format(date),
          labelDayButton: (date) => {
            const key = dayOfDate(date);
            const count = days.get(key)?.count;
            const name = formatDay(key, FORMAT_LOCALE[locale]);
            return count ? `${name}, ${t('calendar.count', { count })}` : name;
          },
        }}
        classNames={{
          months: 'relative',
          month_caption: 'flex min-h-15 items-center justify-center px-16',
          caption_label: 'text-h3 font-semibold first-letter:uppercase',
          nav: 'absolute inset-x-2 top-2 flex justify-between',
          button_previous: NAV_BUTTON,
          button_next: NAV_BUTTON,
          month_grid: 'w-full table-fixed border-collapse',
          weekday:
            'h-9 truncate border-y border-border text-center text-small font-medium text-text-muted',
          week: 'border-b border-border last:border-b-0',
          day: 'h-px border-e border-border p-0 align-top last:border-e-0',
          day_button:
            'flex size-full min-h-13 flex-col items-center gap-1 p-1 -outline-offset-2 transition-colors hover:bg-surface-muted md:min-h-32 md:items-start',
          outside: 'bg-bg text-text-muted',
        }}
      />
    </DaysContext>
  );
}
