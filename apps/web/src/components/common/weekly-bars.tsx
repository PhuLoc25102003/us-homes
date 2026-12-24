'use client';

import {
  Bar,
  BarChart,
  BarStack,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatNumber } from '@/lib/utils';
import { ChartTooltip } from './chart-tooltip';

const COLORS = ['var(--chart-1)', 'var(--chart-2)'] as const;
const TICK = { fill: 'var(--text-muted)', fontSize: 12 };

export interface Week {
  /** Thứ Hai, dạng `2026-12-21`. */
  start: string;
  /** Số của từng nhóm, cùng thứ tự với `series`. */
  values: number[];
}

interface Props {
  series: string[];
  weeks: Week[];
  formatDay: (day: string) => string;
}

/** Phần dùng Recharts của `WeeklyChart`. Không import thẳng: tải bằng `next/dynamic`. */
export default function WeeklyBars({ series, weeks, formatDay }: Props) {
  // `width="auto"` của Recharts đôi khi đo trước khi có chữ, làm số bị cắt mất.
  const max = Math.max(...weeks.map(({ values }) => values.reduce((sum, value) => sum + value, 0)));
  const axisWidth = 16 + 8 * formatNumber(max).length;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={weeks} accessibilityLayer={false} margin={{ top: 8, right: 4, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="start"
          tickFormatter={formatDay}
          tick={TICK}
          tickLine={false}
          axisLine={{ stroke: 'var(--border-strong)' }}
          minTickGap={24}
        />
        <YAxis
          width={axisWidth}
          allowDecimals={false}
          tickCount={4}
          tickFormatter={formatNumber}
          tick={TICK}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ fill: 'var(--surface-muted)', stroke: 'none' }}
          content={({ active, payload }) => {
            const week = payload[0]?.payload as Week | undefined;
            if (!active || !week) return null;
            return (
              <ChartTooltip
                title={formatDay(week.start)}
                rows={series.map((name, index) => ({
                  name,
                  value: formatNumber(week.values[index] ?? 0),
                  color: COLORS[index],
                }))}
              />
            );
          }}
        />
        <BarStack radius={[4, 4, 0, 0]}>
          {series.map((name, index) => (
            <Bar
              key={name}
              name={name}
              dataKey={(week: Week) => week.values[index]}
              fill={COLORS[index]}
              stroke="var(--surface)"
              strokeWidth={1}
              maxBarSize={28}
              // Thu gọn menu làm biểu đồ đổi bề ngang: không vẽ lại từ đầu mỗi lần.
              isAnimationActive={false}
            />
          ))}
        </BarStack>
      </BarChart>
    </ResponsiveContainer>
  );
}
