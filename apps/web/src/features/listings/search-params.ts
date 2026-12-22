import {
  bboxSchema,
  LISTING_SORTS,
  LISTING_STATUSES,
  PROPERTY_TYPES,
  type ListingFilters,
} from '@homes/shared';
import {
  createParser,
  createSerializer,
  parseAsFloat,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  type inferParserType,
} from 'nuqs/server';
import { parsePlace, type Place } from './place';

/** Cách xem kết quả. Chỉ đổi giao diện, không gửi lên API. */
export const SEARCH_VIEWS = ['list', 'map'] as const;

/** Khung bản đồ `west,south,east,north`, làm tròn khoảng 10 m để cache dùng lại được. */
const parseAsBbox = createParser({
  parse: (value) => bboxSchema.safeParse(value).data ?? null,
  serialize: (bbox) => bbox.map((degrees) => Number(degrees.toFixed(4))).join(','),
  eq: (a, b) => a.every((degrees, index) => degrees === b[index]),
});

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
  bbox: parseAsBbox,
};

/** Bộ lọc của trang quản lý nhà. `null` là mọi trạng thái. */
export const managedParsers = { status: parseAsStringLiteral(LISTING_STATUSES) };

/** Tạo link tới trang tìm kiếm với bộ lọc có sẵn: `serializeSearch(routes.homes, { city })`. */
export const serializeSearch = createSerializer(searchParsers);

export type SearchState = inferParserType<typeof searchParsers>;

/** Bỏ mọi điều kiện, giữ cách xem và thứ tự sắp xếp. */
export const NO_FILTERS = {
  state: null,
  city: null,
  zip: null,
  type: null,
  minPrice: null,
  maxPrice: null,
  beds: null,
  baths: null,
  bbox: null,
};

/** Nơi đang tìm. Form ở trang chủ gửi cả câu trong `city`, nên phải hiểu lại. */
export function toPlace({ state, city, zip }: SearchState): Place {
  if (zip || state || !city) return { city, state: state?.toUpperCase() ?? null, zip };
  return parsePlace(city);
}

/** Khoảng giá, tự đổi chỗ khi khách nhập ngược. */
export function toPriceRange({ minPrice, maxPrice }: SearchState) {
  return minPrice != null && maxPrice != null && minPrice > maxPrice
    ? { minPrice: maxPrice, maxPrice: minPrice }
    : { minPrice, maxPrice };
}

/** Đổi state trên URL thành bộ lọc gửi API, bỏ các giá trị rỗng. */
export function toFilters(state: SearchState): ListingFilters {
  const { type, beds, baths, sort } = state;
  const { state: usState, city, zip } = toPlace(state);
  const { minPrice, maxPrice } = toPriceRange(state);
  return {
    status: 'active',
    sort,
    ...(usState ? { state: usState } : {}),
    ...(city ? { city } : {}),
    ...(zip ? { zip } : {}),
    ...(type ? { type } : {}),
    ...(minPrice != null ? { minPrice } : {}),
    ...(maxPrice != null ? { maxPrice } : {}),
    ...(beds != null ? { beds } : {}),
    ...(baths != null ? { baths } : {}),
  };
}
