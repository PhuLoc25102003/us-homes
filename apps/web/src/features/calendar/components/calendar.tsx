'use client';

import { parseAsString, useQueryState } from 'nuqs';
import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageListSkeleton } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { dateOfDay, FORMAT_LOCALE, formatDay } from '@/lib/format-day';
import { useLocale } from '@/lib/use-locale';
import { localDay } from '@/lib/utils';
import { AddNote } from './add-note';
import { DayAgenda } from './day-agenda';
import { MonthPicker } from './month-picker';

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

function MonthAndDay({ agentId, isManager, today }: Props & { today: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [picked, setPicked] = useQueryState('day', parseAsString);
  const day = isDay(picked) ? picked : today;
  const [month, setMonth] = useState(() => dateOfDay(day));
  const pick = (next: string) => {
    setMonth(dateOfDay(next));
    void setPicked(next === today ? null : next);
  };
  return (
    <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)] xl:items-start">
      <MonthPicker {...{ day, today, month, agentId }} onMonth={setMonth} onPick={pick} />
      <section aria-labelledby="calendar-day" className="flex min-w-0 flex-col gap-4">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
          <h2 id="calendar-day" className="font-display text-h1 font-light first-letter:uppercase">
            {formatDay(day, FORMAT_LOCALE[locale])}
          </h2>
          {day === today ? null : (
            <Button variant="secondary" onClick={() => pick(today)}>
              {t('calendar.today')}
            </Button>
          )}
        </div>
        <DayAgenda {...{ day, today, agentId }} showAgent={isManager} />
        <AddNote key={day} day={day} />
      </section>
    </div>
  );
}
