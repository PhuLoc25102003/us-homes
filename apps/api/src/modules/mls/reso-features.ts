import { homeFeaturesSchema, type HomeFeature } from '@homes/shared';

/** So tên không phân biệt hoa thường, khoảng trắng và dấu: `Forced Air`, `ForcedAir`. */
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');

type Lookup = Record<string, HomeFeature>;

const APPLIANCES: Lookup = {
  dishwasher: 'dishwasher',
  disposal: 'disposal',
  dryer: 'dryer',
  washer: 'washer',
  washerdryer: 'washer',
  microwave: 'microwave',
  refrigerator: 'refrigerator',
  freestandingrefrigerator: 'refrigerator',
  builtinrefrigerator: 'refrigerator',
  gasrange: 'gas_range',
  freestandinggasrange: 'gas_range',
  gascooktop: 'gas_range',
  electricrange: 'electric_range',
  freestandingelectricrange: 'electric_range',
  electriccooktop: 'electric_range',
  inductioncooktop: 'electric_range',
};
const PORCH: Lookup = {
  patio: 'patio',
  coveredpatio: 'patio',
  deck: 'deck',
  balcony: 'balcony',
};
const PARKING: Lookup = {
  attached: 'attached_garage',
  attachedgarage: 'attached_garage',
  detached: 'detached_garage',
  detachedgarage: 'detached_garage',
  carport: 'carport',
  attachedcarport: 'carport',
  detachedcarport: 'carport',
  driveway: 'driveway',
  assigned: 'assigned_parking',
  deeded: 'assigned_parking',
  onstreet: 'street_parking',
  electricvehiclechargingstations: 'ev_charger',
};
const AMENITIES: Lookup = { pool: 'hoa_pool', fitnesscenter: 'hoa_gym', security: 'hoa_security' };

/** Tên trường của RESO Data Dictionary, rồi giá trị trong trường đó. Giá trị không có ở đây thì bỏ qua. */
const FIELDS: Record<string, Lookup> = {
  Heating: {
    forcedair: 'forced_air',
    heatpump: 'heat_pump',
    radiant: 'radiant_heat',
    radiantfloor: 'radiant_heat',
    baseboard: 'baseboard_heat',
  },
  Cooling: {
    centralair: 'central_air',
    ductless: 'mini_split',
    minisplit: 'mini_split',
    wallwindowunits: 'window_ac',
    windowunits: 'window_ac',
    ceilingfans: 'ceiling_fans',
  },
  Flooring: {
    hardwood: 'hardwood',
    wood: 'hardwood',
    tile: 'tile_floor',
    ceramictile: 'tile_floor',
    carpet: 'carpet',
    laminate: 'laminate',
    luxuryvinyl: 'vinyl_plank',
    concrete: 'concrete_floor',
  },
  Appliances: APPLIANCES,
  InteriorFeatures: {
    highceilings: 'high_ceilings',
    vaultedceilings: 'high_ceilings',
    cathedralceilings: 'high_ceilings',
    walkinclosets: 'walk_in_closet',
    kitchenisland: 'kitchen_island',
    pantry: 'pantry',
    smarthome: 'smart_home',
  },
  LaundryFeatures: {
    laundryroom: 'laundry_room',
    commonarea: 'shared_laundry',
    washerhookup: 'laundry_hookups',
    electricdryerhookup: 'laundry_hookups',
    gasdryerhookup: 'laundry_hookups',
  },
  WindowFeatures: { skylights: 'skylights' },
  Basement: {
    finished: 'finished_basement',
    unfinished: 'unfinished_basement',
    crawlspace: 'crawl_space',
  },
  FoundationDetails: { slab: 'slab_foundation' },
  ParkingFeatures: PARKING,
  CarportYN: { true: 'carport' },
  FireplaceYN: { true: 'fireplace' },
  PoolPrivateYN: { true: 'pool' },
  SpaYN: { true: 'hot_tub' },
  PatioAndPorchFeatures: PORCH,
  ExteriorFeatures: {
    ...PORCH,
    garden: 'garden',
    outdoorkitchen: 'outdoor_kitchen',
  },
  Fencing: { fenced: 'fenced_yard', full: 'fenced_yard', backyard: 'fenced_yard' },
  LotFeatures: {
    sprinklersinfront: 'sprinklers',
    sprinklersinrear: 'sprinklers',
    garden: 'garden',
  },
  OtherStructures: { guesthouse: 'guest_house' },
  View: {
    city: 'city_view',
    citylights: 'city_view',
    downtown: 'city_view',
    water: 'water_view',
    ocean: 'water_view',
    lake: 'water_view',
    river: 'water_view',
    bay: 'water_view',
    mountains: 'mountain_view',
    parkgreenbelt: 'park_view',
  },
  ConstructionMaterials: {
    woodsiding: 'wood_siding',
    brick: 'brick',
    brickveneer: 'brick',
    stucco: 'stucco',
    stone: 'stone',
    cementsiding: 'fiber_cement',
    hardiplanktype: 'fiber_cement',
    vinylsiding: 'vinyl_siding',
  },
  Roof: {
    shingle: 'shingle_roof',
    composition: 'shingle_roof',
    asphalt: 'shingle_roof',
    tile: 'tile_roof',
    spanishtile: 'tile_roof',
    metal: 'metal_roof',
    flat: 'flat_roof',
  },
  WaterSource: { public: 'city_water', well: 'well_water' },
  Sewer: { publicsewer: 'city_sewer', septictank: 'septic' },
  Utilities: { naturalgasconnected: 'natural_gas' },
  PowerProductionType: { photovoltaics: 'solar_panels' },
  AssociationFeeIncludes: {
    water: 'hoa_water',
    trash: 'hoa_trash',
    maintenancegrounds: 'hoa_landscaping',
    maintenancestructure: 'hoa_exterior',
    insurance: 'hoa_insurance',
    security: 'hoa_security',
  },
  AssociationAmenities: AMENITIES,
  AccessibilityFeatures: {
    accessibleentrance: 'step_free_entry',
    accessibleapproachwithramp: 'step_free_entry',
    accessibledoors: 'wide_doorways',
    accessibleelevatorinstalled: 'elevator',
  },
};

/** Trường nhiều giá trị là mảng hoặc chuỗi ngăn bằng dấu phẩy, tuỳ máy chủ. */
function valuesOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string');
  if (typeof value === 'string') return value.split(',');
  return typeof value === 'boolean' ? [String(value)] : [];
}

/** Đặc điểm của nhà trong một bản ghi RESO. Chỉ nhận giá trị biết chắc nghĩa, không đoán. */
export function toFeatures(record: unknown): HomeFeature[] {
  if (typeof record !== 'object' || record === null) return [];
  const found = Object.entries(FIELDS).flatMap(([field, lookup]) =>
    valuesOf((record as Record<string, unknown>)[field]).flatMap(
      (value) => lookup[normalize(value)] ?? [],
    ),
  );
  return homeFeaturesSchema.parse([...new Set(found)]);
}
