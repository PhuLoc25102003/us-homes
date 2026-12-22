import type { SavedSearchFilters } from '@homes/shared';
import type { TFunction } from 'i18next';
import { formatUsdShort } from '@/lib/utils';
import { formatPlace } from './place';

type Nullable<T> = { [Key in keyof T]?: T[Key] | null };

/** Khoảng giá đang lọc, `null` khi không lọc. */
export function describePrice(
  t: TFunction,
  { minPrice, maxPrice }: Nullable<Pick<SavedSearchFilters, 'minPrice' | 'maxPrice'>>,
): string | null {
  if (minPrice != null && maxPrice != null) {
    return t('filters.priceRange', {
      min: formatUsdShort(minPrice),
      max: formatUsdShort(maxPrice),
    });
  }
  if (maxPrice != null) return t('filters.priceUpTo', { price: formatUsdShort(maxPrice) });
  if (minPrice != null) return t('filters.priceFrom', { price: formatUsdShort(minPrice) });
  return null;
}

/** Số phòng đang lọc, `null` khi không lọc. */
export function describeRooms(
  t: TFunction,
  { beds, baths }: Nullable<Pick<SavedSearchFilters, 'beds' | 'baths'>>,
): string | null {
  const rooms = [
    beds ? t('filters.bedsMin', { count: beds }) : null,
    baths ? t('filters.bathsMin', { count: baths }) : null,
  ];
  return rooms.filter(Boolean).join(', ') || null;
}

/** Tên của một tìm kiếm đã lưu: "Austin, TX · Up to $750K · 2+ beds". */
export function describeFilters(t: TFunction, filters: SavedSearchFilters): string {
  const { city = null, state = null, zip = null, type } = filters;
  return [
    formatPlace({ city, state, zip }),
    describePrice(t, filters),
    describeRooms(t, filters),
    type ? t(`filters.types.${type}`) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
