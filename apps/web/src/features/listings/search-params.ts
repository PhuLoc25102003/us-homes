import {
  LISTING_SORTS,
  LISTING_STATUSES,
  PROPERTY_TYPES,
  type ListingFilters,
} from '@homes/shared';
import {
  createSerializer,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs/server';

/** Cách xem kết quả. Chỉ đổi giao diện, không gửi lên API. */
export const SEARCH_VIEWS = ['list', 'map'] as const;

/**
 * Import từ `nuqs/server` vì cả server lẫn client đều đọc file này; bản `nuqs` chỉ chạy ở client.
 *
 * Trạng thái tìm kiếm nằm trên URL: chia sẻ link, nút Back, SEO và SSR đều đúng không cần store.
 * Thứ tự khoá ở đây là thứ tự tham số trên URL, giữ cố định để không sinh URL trùng nhau.
 */
export const searchParsers = {
  state: parseAsString,
  city: parseAsString,
  zip: parseAsString,
  type: parseAsStringLiteral(PROPERTY_TYPES),
  minPrice: parseAsInteger,
  maxPrice: parseAsInteger,
  beds: parseAsInteger,
  baths: parseAsFloat,
  sort: parseAsStringLiteral(LISTING_SORTS).withDefault('newest'),
  view: parseAsStringLiteral(SEARCH_VIEWS).withDefault('list'),
};

/** Bộ lọc của trang quản lý nhà. `null` là mọi trạng thái. */
export const managedParsers = { status: parseAsStringLiteral(LISTING_STATUSES) };

/** Tạo link tới trang tìm kiếm với bộ lọc có sẵn: `serializeSearch(routes.homes, { city })`. */
export const serializeSearch = createSerializer(searchParsers);

export type SearchState = inferParserType<typeof searchParsers>;

/** Đổi state trên URL thành bộ lọc gửi API, bỏ các giá trị rỗng. */
export function toFilters(state: SearchState): ListingFilters {
  const { state: usState, city, zip, type, minPrice, maxPrice, beds, baths, sort } = state;
  return {
    status: 'active',
    sort,
    ...(usState ? { state: usState.toUpperCase() } : {}),
    ...(city ? { city } : {}),
    ...(zip ? { zip } : {}),
    ...(type ? { type } : {}),
    ...(minPrice != null ? { minPrice } : {}),
    ...(maxPrice != null ? { maxPrice } : {}),
    ...(beds != null ? { beds } : {}),
    ...(baths != null ? { baths } : {}),
  };
}
