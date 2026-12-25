import {
  featuresIn,
  type FeatureGroup,
  type HomeFeature,
  type HomeRoom,
  type ListingDetail,
} from '@homes/shared';

/** Thứ khách hay tìm nhất đứng trước. Tủ lạnh hay thảm thì nhà nào cũng có, không tính là nổi bật. */
const STAND_OUT = [
  'water_view',
  'mountain_view',
  'city_view',
  'park_view',
  'pool',
  'guest_house',
  'solar_panels',
  'ev_charger',
  'hot_tub',
  'fireplace',
  'finished_basement',
  'high_ceilings',
  'kitchen_island',
  'home_office',
  'outdoor_kitchen',
  'balcony',
  'deck',
  'garden',
  'fenced_yard',
  'walk_in_closet',
  'step_free_entry',
  'elevator',
  'hoa_pool',
  'hoa_gym',
] as const satisfies HomeFeature[];
export type StandOut = (typeof STAND_OUT)[number];

export type Highlight =
  { kind: 'renovated' | 'roof'; year: number } | { kind: 'feature'; feature: StandOut };

const MAX_HIGHLIGHTS = 6;
/** Sửa lâu hơn chừng này thì không còn là điểm đáng khoe. */
const RENOVATED_WITHIN = 10;
const ROOF_WITHIN = 5;

type Details = Pick<ListingDetail, 'features' | 'renovatedYear' | 'roofYear' | 'yearBuilt'>;

/** Vài điều đáng nói nhất của căn nhà. Mái của nhà mới xây thì không tính là mái mới thay. */
export function highlightsOf(home: Details, thisYear: number): Highlight[] {
  const { features, renovatedYear, roofYear, yearBuilt } = home;
  const isRecent = (year: number | null, within: number): year is number =>
    year !== null && thisYear - year <= within && year !== yearBuilt;
  return [
    ...(isRecent(renovatedYear, RENOVATED_WITHIN)
      ? [{ kind: 'renovated' as const, year: renovatedYear }]
      : []),
    ...(isRecent(roofYear, ROOF_WITHIN) ? [{ kind: 'roof' as const, year: roofYear }] : []),
    ...STAND_OUT.filter((feature) => features.includes(feature)).map((feature) => ({
      kind: 'feature' as const,
      feature,
    })),
  ].slice(0, MAX_HIGHLIGHTS);
}

/** Thông tin khách nên hỏi vì tin đăng chưa ghi. */
export type MissingFact = 'yearBuilt' | 'roofYear' | 'heating' | 'cooling' | 'parking' | 'hoa';

export function missingFacts(listing: ListingDetail): MissingFact[] {
  const { type, features, garageSpaces } = listing;
  if (type === 'land') return [];
  const lacks = (group: FeatureGroup) => featuresIn(features, group).length === 0;
  const isShared = type === 'condo';
  const missing: Record<MissingFact, boolean> = {
    yearBuilt: listing.yearBuilt === null,
    // Mái của căn hộ là việc của toà nhà.
    roofYear: !isShared && listing.roofYear === null,
    heating: lacks('heating'),
    cooling: lacks('cooling'),
    parking: garageSpaces === null && lacks('parking'),
    // `0` nghĩa là đã ghi rõ không có phí.
    hoa: (isShared || type === 'townhouse') && listing.hoaMonthlyUsd === null,
  };
  return (Object.keys(missing) as MissingFact[]).filter((fact) => missing[fact]);
}

export interface RoomLevel {
  level: number;
  rooms: HomeRoom[];
}

/** Tầng trệt trước rồi lên trên, tầng hầm sau cùng: đúng thứ tự khách đi xem nhà. */
export function roomLevels(rooms: HomeRoom[]): RoomLevel[] {
  const levels = [...new Set(rooms.map(({ level }) => level))];
  const order = (level: number) => (level === 0 ? Infinity : level);
  return levels
    .toSorted((a, b) => order(a) - order(b))
    .map((level) => ({ level, rooms: rooms.filter((room) => room.level === level) }));
}
