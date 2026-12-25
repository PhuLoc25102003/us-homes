'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type { PricePoint } from '../price-series';

/** Recharts nặng nên tải riêng: phần lớn nhà chưa đổi giá đủ nhiều để có hình này. */
const PriceLine = dynamic(() => import('./price-line'), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

/** Danh sách các lần đổi giá ngay bên dưới có đủ số, nên hình ẩn với trình đọc màn hình. */
export function PriceChart({ points }: { points: PricePoint[] }) {
  return (
    // Trục thời gian luôn chạy từ trái sang phải; theo chiều chữ Ả Rập thì nhãn giá đè lên đường.
    <div aria-hidden data-price-chart dir="ltr" className="mt-4 h-52">
      <PriceLine points={points} />
    </div>
  );
}
