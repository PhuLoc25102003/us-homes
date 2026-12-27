'use client';

import dynamic from 'next/dynamic';
import { startTransition, useEffect, useRef, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { useLocale } from '@/lib/use-locale';
import { cn, formatNumber } from '@/lib/utils';
import { whenNear } from '@/lib/when-near';
import { FRAME } from './frame';
import type { Week } from './weekly-bars';

/** Recharts nặng nên tải riêng, và chỉ khi có biểu đồ để vẽ. */
const loadBars = () => import('./weekly-bars');
const WeeklyBars = dynamic(loadBars, {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

/** Màu theo thứ tự nhóm, không đổi theo số lượng. Cùng thứ tự với `weekly-bars.tsx`. */
const DOTS = ['bg-chart-1', 'bg-chart-2'] as const;

/** Tải sẵn thư viện khi còn cách một đoạn, để cuộn tới là vẽ được ngay. */
const NEAR = '300px';
/** Đã lộ ra khỏi thanh menu đáy của điện thoại. */
const IN_VIEW = '-72px 0px';

type BarsProps = ComponentProps<typeof WeeklyBars>;

/**
 * Recharts vẽ một biểu đồ mất hàng trăm ms trên điện thoại yếu: đợi thấy được mới vẽ, và vẽ ở mức ưu tiên
 * thấp để không chặn lần bấm nào.
 */
function BarsWhenNear(props: Omit<BarsProps, 'size'>) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<BarsProps['size']>();
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const stopLoading = whenNear(element, NEAR, () => void loadBars());
    const stopDrawing = whenNear(element, IN_VIEW, () =>
      startTransition(() => setSize({ width: element.clientWidth, height: element.clientHeight })),
    );
    return () => {
      stopLoading();
      stopDrawing();
    };
  }, []);
  return (
    <div ref={box} className="size-full">
      {size ? <WeeklyBars {...props} size={size} /> : <Skeleton className="size-full" />}
    </div>
  );
}

const totalOf = ({ values }: Week) => values.reduce((sum, value) => sum + value, 0);

interface Props {
  title: string;
  /** Tên một hay hai nhóm, nhóm đầu nằm dưới. */
  series: string[];
  /** Cũ trước. */
  weeks: Week[];
  /** Trang có nhiều phần: chỉ vẽ khi cuộn tới. */
  isLazy?: boolean;
}

/** Số mỗi tuần, có tổng ở đầu. Hai nhóm thì cột chồng để thấy cả tổng lẫn từng nhóm. */
export function WeeklyChart({ title, series, weeks, isLazy = false }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const Bars = isLazy ? BarsWhenNear : WeeklyBars;
  const total = weeks.reduce((sum, week) => sum + totalOf(week), 0);
  const day = (start: string) =>
    new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
      new Date(start),
    );

  return (
    <section className={cn(FRAME, 'flex flex-col p-4 sm:p-5')}>
      <h2 className="text-h3 font-semibold">{title}</h2>
      {total === 0 ? (
        <p className="mt-2 max-w-[65ch] text-text-muted">{t('overview.noneYet')}</p>
      ) : (
        <>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-h2 font-semibold tracking-tight">{formatNumber(total)}</span>
              <span className="text-small text-text-muted">
                {t('overview.lastWeeks', { count: weeks.length })}
              </span>
            </p>
            {series.length > 1 ? (
              <ul className="flex flex-wrap gap-x-5 gap-y-1">
                {series.map((name, index) => (
                  <li key={name} className="flex items-center gap-2 text-small">
                    <span aria-hidden className={cn('size-3 rounded-sm', DOTS[index])} />
                    {name}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {/* Bảng số bên dưới có đủ các con số cho trình đọc màn hình. */}
          <div aria-hidden dir="ltr" className="relative mt-4 min-h-56 flex-1">
            <div className="absolute inset-0">
              <Bars series={series} weeks={weeks} formatDay={day} />
            </div>
          </div>
          <details className="fold mt-3">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center text-small text-text-muted underline underline-offset-4 hover:text-text">
              {t('overview.asTable')}
            </summary>
            <table className="w-full max-w-md text-small tabular-nums">
              <thead>
                <tr className="border-b border-border text-end text-text-muted">
                  <th scope="col" className="py-2 text-start font-normal">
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
                  <tr key={week.start} className="border-b border-border text-end last:border-b-0">
                    <th scope="row" className="py-2 text-start font-normal">
                      {day(week.start)}
                    </th>
                    {series.map((name, index) => (
                      <td key={name}>{formatNumber(week.values[index] ?? 0)}</td>
                    ))}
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
