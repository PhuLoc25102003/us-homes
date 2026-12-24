'use client';

import type { CalendarItem } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { formatTime, formatTimeAt } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { KINDS } from './kinds';

/** Một việc viết gọn trong một hai dòng: hình của loại việc, giờ nếu có, ai hoặc ở đâu. */
export function ItemLine({ item, className }: { item: CalendarItem; className?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { kind, title, time, startsAt, timeZone, part } = item;
  const { icon: Icon, chip } = KINDS[kind];
  const when =
    startsAt && timeZone
      ? formatTimeAt(startsAt, timeZone, locale)
      : time
        ? formatTime(time, locale)
        : part && t(`tour.parts.${part}`);
  return (
    <span
      className={cn(
        'flex min-w-0 items-start gap-1 rounded-sm px-1.5 py-0.5 text-start text-tiny',
        chip,
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span className="sr-only">{t(`calendar.kinds.${kind}`)}</span>
      <span className="line-clamp-2 min-w-0 break-words">
        {when ? <span className="me-1 font-semibold whitespace-nowrap">{when}</span> : null} {title}
      </span>
    </span>
  );
}
