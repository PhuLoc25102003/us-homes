'use client';

import type { Overview } from '@homes/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FRAME } from '@/components/common/message-list';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';

/** Ít hơn chừng này thì cột cao thấp chỉ là ngẫu nhiên, vẽ ra dễ hiểu lầm. */
const MIN_CLIENTS = 10;
/** Cách mấy tuần thì ghi một ngày, để chữ không đè nhau ở màn 360 px. */
const LABEL_EVERY = 4;

const SERIES = [
  { key: 'buyers', color: 'bg-chart-1' },
  { key: 'sellers', color: 'bg-chart-2' },
] as const;

type Week = Overview['weeks'][number];
const totalOf = ({ buyers, sellers }: Week) => buyers + sellers;

/** Khách mới mỗi tuần. Rê hay chạm vào một cột thì phần chú thích đổi sang số của tuần đó. */
export function WeeklyClients({ weeks }: { weeks: Week[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [picked, setPicked] = useState<number | null>(null);
  const total = weeks.reduce((sum, week) => sum + totalOf(week), 0);
  const max = Math.max(1, ...weeks.map(totalOf));
  const shown = weeks[picked ?? weeks.length - 1];
  const day = (start: string) =>
    new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(start),
    );

  return (
    <section className={cn(FRAME, 'p-4 sm:p-5')}>
      <h2 className="text-h2">{t('overview.weekly')}</h2>
      {total < MIN_CLIENTS || !shown ? (
        <p className="mt-2 max-w-[65ch] text-text-muted">
          {t('overview.tooFew', { count: total, min: MIN_CLIENTS })}
        </p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
            <p className="text-text-muted">
              {picked === null || picked === weeks.length - 1
                ? t('overview.thisWeek')
                : t('overview.weekOf', { day: day(shown.start) })}
            </p>
            {SERIES.map(({ key, color }) => (
              <p key={key} className="flex items-center gap-2">
                <span aria-hidden className={cn('size-3 rounded-sm', color)} />
                {t(`inbox.${key}`)}
                <span className="font-semibold tabular-nums">{shown[key]}</span>
              </p>
            ))}
          </div>
          <div
            aria-hidden
            className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 text-tiny text-text-muted"
          >
            <div className="flex flex-col justify-between text-right tabular-nums">
              <span className="-translate-y-1/2">{max}</span>
              <span className="translate-y-1/2">0</span>
            </div>
            <div
              className="flex h-44 border-t border-b border-t-border border-b-border-strong"
              onPointerLeave={() => setPicked(null)}
            >
              {weeks.map((week, index) => (
                <div
                  key={week.start}
                  data-week={week.start}
                  onPointerEnter={() => setPicked(index)}
                  className={cn(
                    'flex flex-1 flex-col items-center justify-end gap-0.5 transition-colors',
                    index === picked && 'bg-surface-muted',
                  )}
                >
                  {[...SERIES]
                    .reverse()
                    .map(({ key, color }) =>
                      week[key] > 0 ? (
                        <span
                          key={key}
                          className={cn('w-3/5 max-w-6 first:rounded-t-sm', color)}
                          style={{ height: `${(week[key] / max) * 100}%` }}
                        />
                      ) : null,
                    )}
                </div>
              ))}
            </div>
            <div className="col-start-2 mt-2 flex">
              {weeks.map(({ start }, index) => (
                <span key={start} className="w-0 flex-1 whitespace-nowrap">
                  {index % LABEL_EVERY === 0 ? day(start) : null}
                </span>
              ))}
            </div>
          </div>
          <details className="mt-3">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center text-small text-text-muted underline underline-offset-4 hover:text-text">
              {t('overview.asTable')}
            </summary>
            <table className="w-full max-w-md text-small tabular-nums">
              <thead>
                <tr className="border-b border-border text-right text-text-muted">
                  <th scope="col" className="py-2 text-left font-normal">
                    {t('overview.week')}
                  </th>
                  {SERIES.map(({ key }) => (
                    <th key={key} scope="col" className="py-2 font-normal">
                      {t(`inbox.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {weeks.toReversed().map((week) => (
                  <tr
                    key={week.start}
                    className="border-b border-border text-right last:border-b-0"
                  >
                    <th scope="row" className="py-2 text-left font-normal">
                      {day(week.start)}
                    </th>
                    <td>{week.buyers}</td>
                    <td>{week.sellers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
