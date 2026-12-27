import type { PriceEvent } from '@homes/shared';
import { SHEET } from '@/components/common/frame';
import { LocalTime } from '@/components/common/local-time';
import type { Translate } from '@/lib/i18n/server';
import { formatUsd } from '@/lib/utils';
import { priceSeries } from '../price-series';
import { PriceChart } from './price-chart';

function describe({ changeUsd, status }: PriceEvent, t: Translate): string {
  if (changeUsd === null) return t('priceHistory.listed');
  const amount = formatUsd(Math.abs(changeUsd));
  return [
    changeUsd < 0 ? t('priceHistory.cut', { amount }) : null,
    changeUsd > 0 ? t('priceHistory.raised', { amount }) : null,
    status ? t(`priceHistory.status.${status}`) : null,
  ]
    .filter(Boolean)
    .join('. ');
}

interface Props {
  /** Mới nhất trước. */
  events: PriceEvent[];
  /** Lúc dựng trang, `null` khi nhà không còn bán. */
  now: string | null;
  t: Translate;
  /** Khung của cả phần, đổi khi đặt cạnh các khung có viền. */
  frame?: string;
}

/**
 * Giá chỉ hiện ở dòng có đổi giá: dòng "Đã bán" mà kèm giá đang rao thì khách tưởng đó là giá bán,
 * thứ mà nhiều bang không công bố.
 */
export function PriceHistory({ events, now, t, frame = SHEET }: Props) {
  if (!events.some(({ changeUsd }) => changeUsd !== null)) return null;
  const points = priceSeries(events, now);
  return (
    <section aria-labelledby="price-history-title" className={frame}>
      <h2
        id="price-history-title"
        className="font-display text-h1 font-light at-work:text-h2 text-balance"
      >
        {t('priceHistory.title')}
      </h2>
      {points ? <PriceChart points={points} /> : null}
      <ol className="mt-3">
        {events.map((event) => (
          <li
            key={event.at}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t border-border py-3 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)_auto]"
          >
            <LocalTime
              value={event.at}
              dateOnly
              className="col-span-2 text-small text-text-muted sm:col-span-1 sm:text-body"
            />
            <span>{describe(event, t)}</span>
            {event.changeUsd === 0 ? null : (
              <span className="font-medium">{formatUsd(event.priceUsd)}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
