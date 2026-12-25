'use client';

import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

const subscribe = () => () => {};

/** Ngày giờ theo múi giờ của người xem. Server không biết múi giờ nên chỉ hiện ngày theo UTC. */
export function LocalTime({
  value,
  dateOnly = false,
  timeOnly = false,
  className,
}: {
  value: string;
  dateOnly?: boolean;
  /** Chỉ giờ, khi ngày đã ghi ở trên. Server không biết giờ của người xem nên để trống. */
  timeOnly?: boolean;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', ...options }).format(
      new Date(value),
    );
  const text = useSyncExternalStore(
    subscribe,
    () => {
      if (timeOnly) return format({ dateStyle: undefined, timeStyle: 'short' });
      return format(dateOnly ? {} : { timeStyle: 'short' });
    },
    () => (timeOnly ? '' : format({ timeZone: 'UTC' })),
  );
  return (
    <time dateTime={value} className={className}>
      {text}
    </time>
  );
}
