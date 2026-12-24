'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { useTranslation } from 'react-i18next';
import { PANEL } from '@/components/common/frame';
import { dateOfDay, dayOfDate, FORMAT_LOCALE, formatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { useCalendarDays } from '../hooks';

/** Luôn vẽ sáu tuần, để khung không cao thấp theo tháng. */
const GRID_DAYS = 42;

/** Ô đầu và ô cuối của trang lịch chứa tháng `month`. Tuần bắt đầu từ Chủ nhật như lịch ở Mỹ. */
function gridOf(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const from = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
  const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + GRID_DAYS - 1);
  return { from: dayOfDate(from), to: dayOfDate(to) };
}

const Chevron = ({ orientation }: { orientation?: string }) => {
  const Icon = orientation === 'left' ? ChevronLeft : ChevronRight;
  return <Icon aria-hidden className="size-5 rtl:rotate-180" />;
};

const NAV_BUTTON =
  'grid size-11 place-items-center rounded-full transition-colors hover:bg-surface-muted';

interface Props {
  day: string;
  today: string;
  month: Date;
  agentId: string | undefined;
  onMonth: (month: Date) => void;
  onPick: (day: string) => void;
}

/** Lịch tháng, ngày có việc có chấm. Chưa đọc được số việc thì vẫn chọn ngày được. */
export function MonthPicker({ day, today, month, agentId, onMonth, onPick }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const days = useCalendarDays({ ...gridOf(month), today, agentId });
  const countOf = new Map(days.data?.map((item) => [item.day, item.count]));
  const intl = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(FORMAT_LOCALE[locale], options);
  const monthName = intl({ month: 'long', year: 'numeric' });
  const shortWeekday = intl({ weekday: 'narrow' });
  const longWeekday = intl({ weekday: 'long' });
  const dayNumber = intl({ day: 'numeric' });
  return (
    <DayPicker
      mode="single"
      required
      showOutsideDays
      fixedWeeks
      weekStartsOn={0}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      className={cn(PANEL, 'sm:p-4')}
      month={month}
      onMonthChange={onMonth}
      selected={dateOfDay(day)}
      onSelect={(date) => onPick(dayOfDate(date))}
      today={dateOfDay(today)}
      modifiers={{ busy: [...countOf.keys()].map(dateOfDay) }}
      components={{ Chevron }}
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
          const count = countOf.get(key);
          const name = formatDay(key, FORMAT_LOCALE[locale]);
          return count ? `${name}, ${t('calendar.count', { count })}` : name;
        },
      }}
      classNames={{
        months: 'relative',
        month_caption: 'flex min-h-11 items-center px-12 justify-center',
        caption_label: 'font-medium first-letter:uppercase',
        nav: 'absolute inset-x-0 top-0 flex justify-between',
        button_previous: NAV_BUTTON,
        button_next: NAV_BUTTON,
        month_grid: 'mt-2 w-full table-fixed border-collapse',
        weekday: 'h-8 text-center text-small font-normal text-text-muted',
        day: 'p-0 text-center',
        day_button:
          'relative mx-auto grid h-11 w-full max-w-11 place-items-center rounded-full transition-colors hover:bg-surface-muted',
        outside: 'text-text-muted',
        today: '*:font-semibold *:text-primary',
        selected: '*:bg-primary *:font-semibold *:text-primary-fg *:hover:bg-primary-hover',
      }}
      modifiersClassNames={{
        busy: '*:after:absolute *:after:bottom-1.5 *:after:size-1 *:after:rounded-full *:after:bg-current',
      }}
    />
  );
}
