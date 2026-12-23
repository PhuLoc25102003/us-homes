'use client';

import { useTranslation } from 'react-i18next';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartTooltip } from '@/components/common/chart-tooltip';
import { useLocale } from '@/lib/use-locale';
import { formatUsd, formatUsdShort } from '@/lib/utils';
import type { PricePoint } from '../price-series';

/** Đủ cho nhãn dài nhất như "$1.25M". `width="auto"` đôi khi đo trước khi có chữ và cắt mất nhãn. */
const AXIS_WIDTH = 60;
const TICK = { fill: 'var(--text-muted)', fontSize: 12 };

/**
 * Giá rao theo thời gian, dạng bậc thang vì giá đứng yên giữa hai lần đổi. Phần dùng Recharts của
 * `PriceChart`. Không import thẳng: tải bằng `next/dynamic`.
 */
export default function PriceLine({ points }: { points: PricePoint[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const last = points.at(-1);
  const day = (time: number) =>
    last?.isNow && time === last.time
      ? t('priceHistory.today')
      : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(time);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={points}
        accessibilityLayer={false}
        margin={{ top: 8, right: 36, left: 0, bottom: 0 }}
      >
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="time"
          type="number"
          domain={['dataMin', 'dataMax']}
          ticks={[points[0]?.time ?? 0, last?.time ?? 0]}
          tickFormatter={day}
          tick={TICK}
          tickLine={false}
          axisLine={{ stroke: 'var(--border-strong)' }}
        />
        <YAxis
          width={AXIS_WIDTH}
          domain={['auto', 'auto']}
          tickCount={4}
          tickFormatter={formatUsdShort}
          tick={TICK}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          cursor={{ stroke: 'var(--border-strong)' }}
          content={({ active, payload }) => {
            const point = payload[0]?.payload as PricePoint | undefined;
            if (!active || !point) return null;
            return (
              <ChartTooltip
                title={day(point.time)}
                rows={[{ name: t('priceHistory.price'), value: formatUsd(point.priceUsd) }]}
              />
            );
          }}
        />
        <Line
          dataKey="priceUsd"
          type="stepAfter"
          stroke="var(--chart-1)"
          strokeWidth={2}
          dot={({ cx, cy, index }) =>
            points[index]?.isNow ? (
              <g key={index} />
            ) : (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={5}
                fill="var(--chart-1)"
                stroke="var(--bg)"
                strokeWidth={2}
              />
            )
          }
          activeDot={{ r: 6, fill: 'var(--chart-1)', stroke: 'var(--bg)', strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
