'use client';

import type { CalendarDay } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { FRAME, LIST_ROW } from '@/components/common/frame';
import { FORMAT_LOCALE, formatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { ItemLine } from './item-line';

interface Props {
  /** Các ngày có việc, sớm trước. */
  days: CalendarDay[];
  onPick: (day: string) => void;
}

/** Điện thoại: ô lịch quá nhỏ để ghi chữ, nên các ngày có việc xếp thành danh sách dưới lịch. */
export function MonthList({ days, onPick }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  if (days.length === 0) {
    return <p className="text-text-muted">{t('calendar.monthEmpty')}</p>;
  }
  return (
    <ul className={FRAME}>
      {days.map(({ day, count, items }) => (
        <li key={day} className={cn(LIST_ROW, 'px-0 sm:px-0')}>
          <button
            type="button"
            onClick={() => onPick(day)}
            className="flex w-full flex-col items-start gap-2 px-4 py-3 -outline-offset-2 transition-colors hover:bg-surface-muted"
          >
            <span className="font-medium first-letter:uppercase">
              {formatDay(day, FORMAT_LOCALE[locale])}
            </span>
            {items.map((item) => (
              <ItemLine
                key={`${item.kind}-${item.id}`}
                item={item}
                className="max-w-full py-1 text-small"
              />
            ))}
            {count > items.length ? (
              <span className="text-small text-text-muted">
                {t('calendar.more', { count: count - items.length })}
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
}
