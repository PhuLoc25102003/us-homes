import { LISTING_SORTS, PROPERTY_TYPES, type ListingFilters } from '@homes/shared';
import {
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs/server';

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
};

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
