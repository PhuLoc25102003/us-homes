'use client';

import type { ListingCard } from '@homes/shared';
import { CalendarDays, HousePlus, TrendingDown } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { isNewHome, type HomeTag } from '../home-tag';
import { ListingStatus } from './listing-status';
import { PriceCut } from './price-cut';

export const TAG_ICON = {
  openHouse: CalendarDays,
  priceCut: TrendingDown,
  new: HousePlus,
} satisfies Record<HomeTag, unknown>;

const TAG = 'rounded-full bg-surface px-2.5 py-1 text-tiny font-medium text-text shadow-sm';
const never = () => () => undefined;

/** Nhãn trên góc ảnh. Nhà đang bán là chuyện thường nên không ghi; chỉ ghi điều khác thường. */
export function HomeTags({ home }: { home: ListingCard }) {
  const { t } = useTranslation();
  // Trang tĩnh dựng từ trước, nên chỉ trình duyệt mới biết nhà còn mới hay không.
  const isNew = useSyncExternalStore(
    never,
    () => isNewHome(home, Date.now()),
    () => false,
  );
  return (
    <>
      {home.status === 'active' ? null : <ListingStatus status={home.status} />}
      {isNew ? (
        <span className={`${TAG} inline-flex items-center gap-1`}>
          <HousePlus aria-hidden className="size-3.5" />
          {t('listing.tags.new')}
        </span>
      ) : null}
      {home.priceCutUsd ? (
        <span className={TAG}>
          <PriceCut amount={home.priceCutUsd} />
        </span>
      ) : null}
    </>
  );
}
