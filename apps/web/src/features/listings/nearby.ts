import type {
  ListingArea,
  ListingCard,
  NearbyHome,
  NearbyPlace,
  SavedSearchFilters,
} from '@homes/shared';

/** Điều đã biết về một người, chỉ từ việc họ làm trên web này. `searches` gồm cả lần tìm chưa lưu. */
export interface Interests {
  saved: ListingCard[];
  seen: ListingCard[];
  searches: SavedSearchFilters[];
}

/** Lưu nhà nói rõ ý thích hơn tìm kiếm, tìm kiếm rõ hơn chỉ mở ra xem. */
const WEIGHTS = { saved: 3, search: 2, seen: 1 };

interface Weighted<T> {
  value: T;
  weight: number;
}

/** Cộng `weight` của những giá trị trùng `key`, lấy giá trị nặng nhất. Bằng nhau thì giá trị đứng trước. */
function heaviest<T>(items: Weighted<T>[], keyOf: (value: T) => string): Weighted<T> | null {
  const totals = new Map<string, Weighted<T>>();
  for (const { value, weight } of items) {
    const known = totals.get(keyOf(value));
    if (known) known.weight += weight;
    else totals.set(keyOf(value), { value, weight });
  }
  return [...totals.values()].reduce<Weighted<T> | null>(
    (best, item) => (best && best.weight >= item.weight ? best : item),
    null,
  );
}

/** Số ở giữa, để một căn quá đắt không kéo lệch như khi lấy trung bình. */
function middle(items: Weighted<number>[]): number | null {
  const sorted = [...items].sort((a, b) => a.value - b.value);
  const half = sorted.reduce((sum, { weight }) => sum + weight, 0) / 2;
  let passed = 0;
  for (const { value, weight } of sorted) {
    passed += weight;
    if (passed >= half) return value;
  }
  return null;
}

/** Lấy một điều từ mỗi căn nhà và mỗi tìm kiếm. `undefined` là chỗ đó không nói gì. */
function collect<T>(
  { saved, seen, searches }: Interests,
  fromHome: (home: ListingCard) => T,
  fromSearch: (search: SavedSearchFilters) => T | undefined,
): Weighted<T>[] {
  return [
    ...saved.map((home) => ({ value: fromHome(home), weight: WEIGHTS.saved })),
    ...searches.flatMap((search) => {
      const value = fromSearch(search);
      return value === undefined ? [] : [{ value, weight: WEIGHTS.search }];
    }),
    ...seen.map((home) => ({ value: fromHome(home), weight: WEIGHTS.seen })),
  ];
}

/** Thành phố hoặc ZIP khách quan tâm nhất. `null` khi chưa xem, lưu hay tìm gì. */
export function usualPlace(interests: Interests): NearbyPlace | null {
  const places = collect<NearbyPlace>(
    interests,
    ({ city, state }) => ({ city, state }),
    ({ city, state, zip }) => (zip ? { zip } : city ? { city, state } : undefined),
  );
  const best = heaviest(places, ({ city = '', state = '', zip = '' }) =>
    [city.toLowerCase(), state, zip].join('/'),
  );
  return best?.value ?? null;
}

/** Kinh độ tây và đông của bốn múi giờ chính ở Mỹ, theo giờ lệch với UTC. */
const ZONES: Record<number, [west: number, east: number]> = {
  [-5]: [-86.5, -60],
  [-6]: [-102, -86.5],
  [-7]: [-114.5, -102],
  [-8]: [-130, -114.5],
};

/** Giờ lệch với UTC của máy khách. Lấy ngày giữa mùa đông để không dính giờ mùa hè. */
export const utcOffsetHours = () => -new Date(2026, 0, 1).getTimezoneOffset() / 60;

/**
 * Nơi để bắt đầu khi chưa biết gì về khách: thành phố nhiều nhà nhất cùng múi giờ với máy. Khách ở nước
 * khác, hay múi giờ đó chưa có nhà, thì lấy thành phố nhiều nhà nhất. `areas` nhiều nhà đứng trước.
 */
export function startPlace(
  areas: Pick<ListingArea, 'city' | 'state' | 'longitude'>[],
  offsetHours: number,
): { place: NearbyPlace; isInZone: boolean } | null {
  const [west, east] = ZONES[offsetHours] ?? [0, 0];
  const inZone = areas.find(({ longitude }) => longitude > west && longitude <= east);
  const area = inZone ?? areas[0];
  return area ? { place: { city: area.city, state: area.state }, isInZone: Boolean(inZone) } : null;
}

/**
 * Gu của khách chỉ gồm giá, số phòng ngủ và loại nhà. Fair Housing: không thêm gì nói về người mua hay
 * người sống quanh đó, kể cả suy ra từ tên, ngôn ngữ hay khu vực.
 */
function tasteOf(interests: Interests) {
  const types = collect<string>(
    interests,
    ({ type }) => type,
    ({ type }) => type,
  );
  const type = heaviest(types, String);
  const allTypes = types.reduce((sum, { weight }) => sum + weight, 0);
  return {
    priceUsd: middle(
      collect(
        interests,
        ({ priceUsd }) => priceUsd,
        ({ minPrice, maxPrice }) =>
          minPrice !== undefined && maxPrice !== undefined
            ? (minPrice + maxPrice) / 2
            : (maxPrice ?? minPrice),
      ),
    ),
    beds: middle(
      collect(
        interests,
        ({ beds }) => beds,
        ({ beds }) => beds,
      ),
    ),
    // Xem đủ loại thì không phải là thích một loại.
    type: type && type.weight * 2 > allTypes ? type.value : null,
  };
}

export type NearbyReason = 'priceAndBeds' | 'price' | 'beds' | 'type' | 'close';

/** Lệch giá dưới mức này thì gọi là giá tương tự. */
const SIMILAR_PRICE = 0.15;
/** Lệch giá từ mức này trở lên thì coi như hoàn toàn không hợp. */
const FAR_PRICE = 0.5;
const FAR_BEDS = 3;
/** Nhà đã biết rồi thì nhường chỗ, nhưng vẫn hiện khi quanh đó không còn căn nào khác. */
const KNOWN_PENALTY = 3;
const MAX_PICKS = 8;

/**
 * Chọn vài căn hợp nhất trong những căn gần khách, kèm lý do. Khoảng cách, giá, số phòng, loại nhà đều
 * đưa về 0 tới 1 rồi cộng lại, căn ít điểm nhất đứng đầu. Chưa biết gu thì chỉ còn khoảng cách.
 */
export function pickHomes(
  homes: NearbyHome[],
  interests: Interests,
  radiusMiles: number,
): { home: NearbyHome; reason: NearbyReason }[] {
  const { priceUsd, beds, type } = tasteOf(interests);
  const known = new Set([...interests.saved, ...interests.seen].map(({ id }) => id));
  return homes
    .map((home) => {
      const priceGap = priceUsd ? Math.abs(home.priceUsd - priceUsd) / priceUsd : null;
      const bedsGap = beds === null ? null : Math.abs(home.beds - beds);
      const isSimilarPrice = priceGap !== null && priceGap <= SIMILAR_PRICE;
      const isSameBeds = bedsGap === 0 && home.beds > 0;
      const isSameType = home.type === type;
      const reason: NearbyReason =
        isSimilarPrice && isSameBeds
          ? 'priceAndBeds'
          : isSimilarPrice
            ? 'price'
            : isSameBeds
              ? 'beds'
              : isSameType
                ? 'type'
                : 'close';
      const score =
        home.distanceMiles / radiusMiles +
        Math.min(1, (priceGap ?? 0) / FAR_PRICE) +
        Math.min(1, (bedsGap ?? 0) / FAR_BEDS) / 2 +
        (type && !isSameType ? 0.5 : 0) +
        (known.has(home.id) ? KNOWN_PENALTY : 0);
      return { home, reason, score };
    })
    .sort((a, b) => a.score - b.score || a.home.distanceMiles - b.home.distanceMiles)
    .slice(0, MAX_PICKS)
    .map(({ home, reason }) => ({ home, reason }));
}

/** Còn ít hơn mức này thì hàng gợi ý trông trống, thà lặp lại. */
const FEWEST_PICKS = 4;

/** Bỏ những căn đã có ở phần ngay bên dưới, trừ khi bỏ đi thì còn quá ít. */
export function withoutRepeats<T extends { home: { id: string } }>(picks: T[], below: string[]) {
  const fresh = picks.filter(({ home }) => !below.includes(home.id));
  return fresh.length < FEWEST_PICKS ? picks : fresh;
}
