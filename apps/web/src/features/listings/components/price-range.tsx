'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Slider } from '@/components/ui/slider';
import { formatUsdShort } from '@/lib/utils';

export interface PriceRangeValue {
  minPrice: number | null;
  maxPrice: number | null;
}

const range = (from: number, to: number, step: number) =>
  Array.from({ length: (to - from) / step }, (_, index) => from + index * step);

/** Nấc giá: dày ở khoảng nhiều nhà, thưa dần khi đắt. Nấc đầu và nấc cuối là không giới hạn. */
const STOPS = [
  ...range(0, 1_000_000, 50_000),
  ...range(1_000_000, 2_000_000, 100_000),
  ...range(2_000_000, 5_000_000, 500_000),
  5_000_000,
];
const LAST = STOPS.length - 1;

/** Nấc gần nhất, vì giá gõ tay có thể nằm giữa hai nấc. */
function toStop(price: number) {
  const distances = STOPS.map((stop) => Math.abs(stop - price));
  return distances.indexOf(Math.min(...distances));
}

interface Props extends PriceRangeValue {
  onChange: (value: PriceRangeValue) => void;
}

export function PriceRange({ minPrice, maxPrice, onChange }: Props) {
  const { t } = useTranslation();
  // Vị trí trong lúc kéo. Thả tay mới ghi lên URL, để không gọi API theo từng nấc.
  const [dragged, setDragged] = useState<number[] | null>(null);
  const [low = 0, high = LAST] = dragged ?? [
    minPrice == null ? 0 : toStop(minPrice),
    maxPrice == null ? LAST : toStop(maxPrice),
  ];
  const lowText = low === 0 ? t('filters.noMin') : formatUsdShort(STOPS[low] ?? 0);
  const highText = high === LAST ? t('filters.noMax') : formatUsdShort(STOPS[high] ?? 0);
  return (
    <div>
      <p className="flex justify-between gap-4 font-semibold">
        <span>{lowText}</span>
        <span>{highText}</span>
      </p>
      <Slider
        className="mx-1"
        min={0}
        max={LAST}
        minStepsBetweenThumbs={1}
        value={[low, high]}
        thumbs={[
          { label: t('filters.minPrice'), text: lowText },
          { label: t('filters.maxPrice'), text: highText },
        ]}
        onValueChange={setDragged}
        onValueCommit={([from = 0, to = LAST]) => {
          setDragged(null);
          onChange({
            minPrice: from === 0 ? null : (STOPS[from] ?? null),
            maxPrice: to === LAST ? null : (STOPS[to] ?? null),
          });
        }}
      />
    </div>
  );
}
