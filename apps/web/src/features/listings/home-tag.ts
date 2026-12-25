import type { ListingCard } from '@homes/shared';

const DAY = 24 * 60 * 60 * 1000;
const NEW_DAYS = 7;

export type HomeTag = 'openHouse' | 'priceCut' | 'new';

export function isNewHome(
  { status, listedAt }: Pick<ListingCard, 'status' | 'listedAt'>,
  now: number,
) {
  return status === 'active' && now - new Date(listedAt).getTime() < NEW_DAYS * DAY;
}

/** Điều đáng chú ý nhất của một nhà. Việc có hẹn giờ đứng trước, vì qua giờ là lỡ. */
export function homeTag(
  home: Pick<ListingCard, 'status' | 'listedAt' | 'priceCutUsd' | 'nextOpenHouse'>,
  now: number,
): HomeTag | null {
  if (home.nextOpenHouse && new Date(home.nextOpenHouse.endsAt).getTime() > now) return 'openHouse';
  if (home.priceCutUsd) return 'priceCut';
  return isNewHome(home, now) ? 'new' : null;
}
