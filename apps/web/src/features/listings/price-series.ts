import type { PriceEvent } from '@homes/shared';

/** Đổi giá ít hơn chừng này lần thì danh sách các lần đổi đã nói đủ. */
const MIN_CHANGES = 2;

export interface PricePoint {
  time: number;
  priceUsd: number;
  /** Điểm cuối "hôm nay": giá vẫn như lần đổi trước, không phải một lần đổi. */
  isNow: boolean;
}

/**
 * Các điểm của đường giá, cũ trước. `events` mới nhất trước. `now` là `null` khi nhà không còn bán:
 * đường giá dừng ở lần đổi cuối. Trả `null` khi chưa đáng vẽ.
 */
export function priceSeries(events: PriceEvent[], now: string | null): PricePoint[] | null {
  if (events.filter(({ changeUsd }) => changeUsd).length < MIN_CHANGES) return null;
  const points = events
    .map(({ at, priceUsd }) => ({ time: Date.parse(at), priceUsd, isNow: false }))
    .reverse();
  const last = points.at(-1);
  const end = now ? Date.parse(now) : 0;
  if (last && end > last.time) points.push({ time: end, priceUsd: last.priceUsd, isNow: true });
  return points;
}
