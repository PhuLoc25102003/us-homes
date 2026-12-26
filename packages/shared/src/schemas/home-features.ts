import { z } from 'zod';

/**
 * Đặc điểm của căn nhà, chọn từ danh sách để dịch được và để lọc được. Tên không trùng nhau giữa các
 * nhóm. Chỉ mô tả căn nhà, không nói gì về khu dân cư hay người nên ở đó (luật Fair Housing).
 */
export const HOME_FEATURES = {
  interior: [
    'fireplace',
    'high_ceilings',
    'walk_in_closet',
    'home_office',
    'loft',
    'skylights',
    'smart_home',
  ],
  flooring: ['hardwood', 'tile_floor', 'carpet', 'laminate', 'vinyl_plank', 'concrete_floor'],
  basement: ['finished_basement', 'unfinished_basement', 'crawl_space', 'slab_foundation', 'attic'],
  kitchen: [
    'kitchen_island',
    'pantry',
    'gas_range',
    'electric_range',
    'refrigerator',
    'dishwasher',
    'microwave',
    'disposal',
  ],
  laundry: ['laundry_room', 'washer', 'dryer', 'laundry_hookups', 'shared_laundry'],
  heating: ['forced_air', 'heat_pump', 'radiant_heat', 'baseboard_heat'],
  cooling: ['central_air', 'mini_split', 'window_ac', 'ceiling_fans'],
  utilities: [
    'city_water',
    'well_water',
    'city_sewer',
    'septic',
    'natural_gas',
    'solar_panels',
    'generator',
  ],
  parking: [
    'attached_garage',
    'detached_garage',
    'carport',
    'driveway',
    'assigned_parking',
    'street_parking',
    'ev_charger',
  ],
  outdoors: [
    'pool',
    'hot_tub',
    'patio',
    'deck',
    'balcony',
    'fenced_yard',
    'garden',
    'sprinklers',
    'outdoor_kitchen',
    'guest_house',
  ],
  views: ['city_view', 'water_view', 'mountain_view', 'park_view'],
  exterior: ['wood_siding', 'brick', 'stucco', 'stone', 'fiber_cement', 'vinyl_siding'],
  roof: ['shingle_roof', 'tile_roof', 'metal_roof', 'flat_roof'],
  hoa: [
    'hoa_water',
    'hoa_trash',
    'hoa_landscaping',
    'hoa_exterior',
    'hoa_insurance',
    'hoa_pool',
    'hoa_gym',
    'hoa_security',
  ],
  access: ['step_free_entry', 'wide_doorways', 'elevator'],
} as const;
export type FeatureGroup = keyof typeof HOME_FEATURES;
export type HomeFeature = (typeof HOME_FEATURES)[FeatureGroup][number];
export const FEATURE_GROUPS = Object.keys(HOME_FEATURES) as FeatureGroup[];
const ALL_FEATURES = Object.values(HOME_FEATURES).flat() as [HomeFeature, ...HomeFeature[]];

export const homeFeatureSchema = z.enum(ALL_FEATURES);

/** Đặc điểm người mua hay tìm, cho bộ lọc và bảng so sánh. Cả danh sách thì quá dài để chọn. */
export const SEARCH_FEATURES = [
  'pool',
  'fenced_yard',
  'deck',
  'balcony',
  'guest_house',
  'water_view',
  'fireplace',
  'home_office',
  'hardwood',
  'finished_basement',
  'laundry_room',
  'central_air',
  'solar_panels',
  'ev_charger',
  'step_free_entry',
  'elevator',
] as const satisfies readonly HomeFeature[];
/** Bỏ mục trùng, xếp theo thứ tự của danh sách gốc: chọn lại đúng các mục cũ thì không tính là đổi. */
export const homeFeaturesSchema = z
  .array(homeFeatureSchema)
  .max(ALL_FEATURES.length)
  .transform((picked) => ALL_FEATURES.filter((feature) => picked.includes(feature)));

/** Đọc từ database: mục không còn trong danh sách thì bỏ, không làm hỏng cả trang. */
export const knownFeatures = (stored: readonly string[]): HomeFeature[] =>
  ALL_FEATURES.filter((feature) => stored.includes(feature));

/**
 * Bộ lọc theo đặc điểm: `pool,ev_charger`. Giữ là chuỗi để URL, query string và tìm kiếm đã lưu dùng
 * chung một dạng; luôn xếp lại theo danh sách gốc để cùng lựa chọn thì ra cùng một chuỗi.
 */
export const featureListSchema = z
  .string()
  .max(1000)
  .refine(
    (text) => text.split(',').every((code) => homeFeatureSchema.safeParse(code).success),
    'Unknown feature',
  )
  .overwrite((text) => knownFeatures(text.split(',')).join(','));

/** Các đặc điểm trong bộ lọc. Không lọc thì rỗng. */
export const listedFeatures = (text: string | null | undefined): HomeFeature[] =>
  knownFeatures(text?.split(',') ?? []);

export const featuresIn = (features: readonly HomeFeature[], group: FeatureGroup): HomeFeature[] =>
  features.filter((feature) => (HOME_FEATURES[group] as readonly HomeFeature[]).includes(feature));

export const ROOM_KINDS = [
  'living_room',
  'family_room',
  'dining_room',
  'kitchen',
  'primary_bedroom',
  'bedroom',
  'bathroom',
  'office',
  'laundry',
  'garage',
  'other',
] as const;
export const roomKindSchema = z.enum(ROOM_KINDS);
export type RoomKind = z.infer<typeof roomKindSchema>;

export const MAX_ROOMS = 30;
/** Cạnh của phòng, tính bằng foot, lẻ tới một phần mười. */
const roomSide = z
  .number()
  .min(1)
  .max(200)
  .overwrite((feet) => Math.round(feet * 10) / 10);

export const homeRoomSchema = z.object({
  kind: roomKindSchema,
  /** Tầng: `0` là tầng hầm, `1` là tầng trệt. */
  level: z.number().int().min(0).max(10),
  widthFt: roomSide,
  lengthFt: roomSide,
});
export type HomeRoom = z.infer<typeof homeRoomSchema>;
export const homeRoomsSchema = z.array(homeRoomSchema).max(MAX_ROOMS);
