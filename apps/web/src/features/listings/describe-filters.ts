import { listedFeatures, type FilterName, type SavedSearchFilters } from '@homes/shared';
import type { TFunction } from 'i18next';
import { formatNumber, formatUsd, formatUsdShort } from '@/lib/utils';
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

/** Mức trả mỗi tháng đang lọc, `null` khi không lọc. */
export function describeMonthly(
  t: TFunction,
  { maxMonthly, downUsd }: Nullable<Pick<SavedSearchFilters, 'maxMonthly' | 'downUsd'>>,
): string | null {
  if (maxMonthly == null) return null;
  const price = formatUsd(maxMonthly);
  return downUsd == null
    ? t('filters.monthlyUpTo', { price })
    : t('filters.monthlyWithDown', { price, down: formatUsdShort(downUsd) });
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

/** Chữ của từng điều kiện. Điều kiện không dùng thì rỗng hoặc `null`. */
export function describeEach(
  t: TFunction,
  filters: SavedSearchFilters,
): Record<FilterName, string | null> {
  const { city = null, state = null, zip = null, type } = filters;
  const { beds, baths, minSqft, minYear, maxHoa, keyword, openHouse } = filters;
  const { minGarage, maxStories, features } = filters;
  return {
    place: formatPlace({ city, state, zip }),
    price: describePrice(t, filters),
    monthly: describeMonthly(t, filters),
    beds: describeRooms(t, { beds }),
    baths: describeRooms(t, { baths }),
    type: type ? t(`filters.types.${type}`) : null,
    sqft: minSqft ? t('filters.sqftMin', { size: formatNumber(minSqft) }) : null,
    year: minYear ? t('filters.yearMin', { year: minYear }) : null,
    hoa:
      maxHoa === undefined
        ? null
        : maxHoa
          ? t('filters.hoaMax', { price: formatUsd(maxHoa) })
          : t('filters.hoaNone'),
    garage: minGarage ? t('filters.garageMin', { number: minGarage }) : null,
    stories: maxStories
      ? maxStories === 1
        ? t('filters.oneStory')
        : t('filters.storiesMax', { number: maxStories })
      : null,
    features:
      listedFeatures(features)
        .map((feature) => t(`features.names.${feature}`))
        .join(' · ') || null,
    keyword: keyword ? t('filters.keywordText', { keyword }) : null,
    openHouse: openHouse ? t('openHouse.weekend') : null,
  };
}

/** Tên của một tìm kiếm đã lưu: "Austin, TX · Up to $750K · 2+ beds". */
export function describeFilters(t: TFunction, filters: SavedSearchFilters): string {
  return Object.values(describeEach(t, filters)).filter(Boolean).join(' · ');
}
