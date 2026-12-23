'use client';

import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

const subscribe = () => () => {};

/** Ngày giờ theo múi giờ của người xem. Server không biết múi giờ nên chỉ hiện ngày theo UTC. */
export function LocalTime({
  value,
  dateOnly = false,
  className,
}: {
  value: string;
  dateOnly?: boolean;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', ...options }).format(
      new Date(value),
    );
  const text = useSyncExternalStore(
    subscribe,
    () => format(dateOnly ? {} : { timeStyle: 'short' }),
    () => format({ timeZone: 'UTC' }),
  );
  return (
    <time dateTime={value} className={className}>
      {text}
    </time>
  );
}
