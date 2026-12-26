import {
  bboxSchema,
  FILTER_FIELDS,
  HOME_NEEDS,
  LISTING_SORTS,
  MANAGED_STATUSES,
  MANAGED_SORTS,
  listingFiltersSchema,
  OVERVIEW_ROWS,
  PROPERTY_TYPES,
  type FilterName,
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

/**
 * Cách xem kết quả. Chỉ đổi giao diện, không gửi lên API. `split`: màn rộng có bản đồ cạnh danh sách, màn
 * hẹp chỉ có danh sách. `map`: màn hẹp chỉ có bản đồ. `list`: không có bản đồ.
 */
export const SEARCH_VIEWS = ['split', 'list', 'map'] as const;

/** Khung bản đồ `west,south,east,north`, làm tròn khoảng 10 m để cache dùng lại được. */
const parseAsBbox = createParser({
  parse: (value) => bboxSchema.safeParse(value).data ?? null,
  serialize: (bbox) => bbox.map((degrees) => Number(degrees.toFixed(4))).join(','),
  eq: (a, b) => a.every((degrees, index) => degrees === b[index]),
});

type NumberFilter =
  'minSqft' | 'minYear' | 'maxHoa' | 'minGarage' | 'maxStories' | 'maxMonthly' | 'downUsd';

/** Số theo đúng giới hạn của API. Ngoài giới hạn thì coi như không lọc. */
const parseAsFilter = (field: NumberFilter) =>
  createParser<number>({
    parse: (value) =>
      value ? (listingFiltersSchema.shape[field].safeParse(value).data ?? null) : null,
    serialize: String,
  });

const parseAsKeyword = createParser<string>({
  parse: (value) => listingFiltersSchema.shape.keyword.safeParse(value).data ?? null,
  serialize: String,
});

const parseAsFeatures = createParser<string>({
  parse: (value) => listingFiltersSchema.shape.features.safeParse(value).data ?? null,
  serialize: String,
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
  maxMonthly: parseAsFilter('maxMonthly'),
  downUsd: parseAsFilter('downUsd'),
  beds: parseAsInteger,
  baths: parseAsFloat,
  minSqft: parseAsFilter('minSqft'),
  minYear: parseAsFilter('minYear'),
  maxHoa: parseAsFilter('maxHoa'),
  minGarage: parseAsFilter('minGarage'),
  maxStories: parseAsFilter('maxStories'),
  features: parseAsFeatures,
  keyword: parseAsKeyword,
  openHouse: parseAsStringLiteral(['weekend']),
  sort: parseAsStringLiteral(LISTING_SORTS).withDefault('newest'),
  view: parseAsStringLiteral(SEARCH_VIEWS).withDefault('split'),
  bbox: parseAsBbox,
};

/** Bộ lọc của trang quản lý nhà. `null` là không lọc. */
export const managedParsers = {
  text: parseAsString.withDefault(''),
  status: parseAsStringLiteral(MANAGED_STATUSES),
  agent: parseAsString,
  needs: parseAsStringLiteral(HOME_NEEDS),
  sort: parseAsStringLiteral(MANAGED_SORTS).withDefault('newest'),
  page: parseAsInteger.withDefault(1),
};
export type ManagedState = inferParserType<typeof managedParsers>;
/** Trang sửa nhà giữ bộ lọc trên URL, để nút quay lại về đúng chỗ đang xem. */
export const serializeManaged = createSerializer(managedParsers);

/** Giá trị `agent` trên URL khi agent chọn xem nhà của cả công ty. */
export const EVERYONE = 'all';

/** `mineId`: người chưa chọn gì thì chỉ xem nhà của chính mình. */
export const toManagedFilter = (
  { text, status, agent, needs, sort, page }: ManagedState,
  mineId?: string,
) => ({
  text: text.slice(0, 100),
  status: status ?? undefined,
  agentId: agent === EVERYONE ? undefined : (agent ?? mineId),
  needs: needs ?? undefined,
  sort,
  page: Math.max(1, page),
});
/** Nhà do một người đứng tên, ở trang chi tiết của họ. */
export const agentHomesFilter = (agentId: string, page = 1): ManagedFilter => ({ agentId, page });
export type ManagedFilter = Partial<ReturnType<typeof toManagedFilter>> & { limit?: number };
/** Nhà đang bán được hỏi nhiều nhất, ở trang Overview. */
export const popularHomesFilter = (agentId?: string): ManagedFilter => ({
  agentId,
  status: 'active',
  sort: 'messages',
  limit: OVERVIEW_ROWS,
});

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
  maxMonthly: null,
  downUsd: null,
  beds: null,
  baths: null,
  minSqft: null,
  minYear: null,
  maxHoa: null,
  minGarage: null,
  maxStories: null,
  features: null,
  keyword: null,
  openHouse: null,
  bbox: null,
};

/** Bỏ một điều kiện. Vùng bản đồ cũng là nơi đang tìm. */
export const withoutFilter = (filter: FilterName): Partial<typeof NO_FILTERS> => ({
  ...Object.fromEntries(FILTER_FIELDS[filter].map((field) => [field, null])),
  ...(filter === 'place' ? { bbox: null } : {}),
});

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
  const { type, beds, baths, sort, minSqft, minYear, maxHoa, keyword, openHouse } = state;
  const { maxMonthly, downUsd, minGarage, maxStories, features } = state;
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
    ...(maxMonthly != null ? { maxMonthly } : {}),
    // Một mình tiền trả trước không lọc gì.
    ...(maxMonthly != null && downUsd != null ? { downUsd } : {}),
    ...(beds != null ? { beds } : {}),
    ...(baths != null ? { baths } : {}),
    ...(minSqft != null ? { minSqft } : {}),
    ...(minYear != null ? { minYear } : {}),
    ...(maxHoa != null ? { maxHoa } : {}),
    ...(minGarage != null ? { minGarage } : {}),
    ...(maxStories != null ? { maxStories } : {}),
    ...(features ? { features } : {}),
    ...(keyword ? { keyword } : {}),
    ...(openHouse ? { openHouse } : {}),
  };
}
