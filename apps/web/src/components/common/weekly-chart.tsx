'use client';

import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { useLocale } from '@/lib/use-locale';
import { cn } from '@/lib/utils';
import { FRAME } from './message-list';
import type { Week } from './weekly-bars';

/** Ít hơn chừng này thì cột cao thấp chỉ là ngẫu nhiên, vẽ ra dễ hiểu lầm. */
const MIN_TOTAL = 10;
/** Recharts nặng nên tải riêng, và chỉ khi có biểu đồ để vẽ. */
const WeeklyBars = dynamic(() => import('./weekly-bars'), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

/** Màu theo thứ tự nhóm, không đổi theo số lượng. Cùng thứ tự với `weekly-bars.tsx`. */
const DOTS = ['bg-chart-1', 'bg-chart-2'] as const;

const totalOf = ({ values }: Week) => values[0] + values[1];

interface Props {
  title: string;
  /** Tên hai nhóm, nhóm đầu nằm dưới. */
  series: [string, string];
  /** Cũ trước. */
  weeks: Week[];
}

/** Hai nhóm người mới mỗi tuần, cột chồng để thấy cả tổng lẫn từng nhóm. Ít người quá thì không vẽ. */
export function WeeklyChart({ title, series, weeks }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const total = weeks.reduce((sum, week) => sum + totalOf(week), 0);
  const day = (start: string) =>
    new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(start),
    );

  return (
    <section className={cn(FRAME, 'p-4 sm:p-5')}>
      <h2 className="text-h2">{title}</h2>
      {total < MIN_TOTAL ? (
        <p className="mt-2 max-w-[65ch] text-text-muted">
          {t('overview.tooFew', { count: total, min: MIN_TOTAL })}
        </p>
      ) : (
        <>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
            {series.map((name, index) => (
              <li key={name} className="flex items-center gap-2 text-small">
                <span aria-hidden className={cn('size-3 rounded-sm', DOTS[index])} />
                {name}
              </li>
            ))}
          </ul>
          {/* Bảng số bên dưới có đủ các con số cho trình đọc màn hình. */}
          <div aria-hidden className="mt-4 h-56">
            <WeeklyBars series={series} weeks={weeks} formatDay={day} />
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
                  {series.map((name) => (
                    <th key={name} scope="col" className="py-2 font-normal">
                      {name}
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
                    <td>{week.values[0]}</td>
                    <td>{week.values[1]}</td>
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
