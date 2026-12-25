import type { HomeFeature, HomeRoom } from '@homes/shared';
import type { Prisma, PrismaClient } from '../src/generated/prisma/client';

type DemoHome = Prisma.ListingGetPayload<{
  select: {
    id: true;
    type: true;
    beds: true;
    sqft: true;
    yearBuilt: true;
    description: true;
  };
}>;

/** Số cố định theo id, để mỗi nhà mỗi khác mà chạy lại vẫn ra như cũ. */
const seedOf = (id: string) =>
  [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 1_000_003, 7);
const NOW = new Date().getFullYear();

/** Phòng có diện tích cho trước, cạnh làm tròn nửa foot. */
function room(kind: HomeRoom['kind'], level: number, area: number, ratio = 1.2): HomeRoom {
  const side = (feet: number) => Math.max(5, Math.round(feet * 2) / 2);
  return {
    kind,
    level,
    widthFt: side(Math.sqrt(area / ratio)),
    lengthFt: side(Math.sqrt(area * ratio)),
  };
}

function roomsOf({ beds, sqft }: DemoHome, stories: number, isCondo: boolean): HomeRoom[] {
  const total = sqft ?? 1200;
  const up = stories > 1 ? 2 : 1;
  // Phần còn lại là phòng tắm, hành lang và tủ.
  const bedroom = Math.min(170, total * 0.09, (total * 0.3) / Math.max(1, beds - 1));
  return [
    room('living_room', 1, total * 0.16, 1.35),
    room('kitchen', 1, total * 0.09, 1.15),
    ...(isCondo ? [] : [room('dining_room', 1, total * 0.07, 1.1)]),
    room('primary_bedroom', up, total * 0.11, 1.15),
    ...Array.from({ length: Math.max(0, beds - 1) }, (_, index) =>
      room('bedroom', up, bedroom * (1 - index * 0.06), 1.05 + index * 0.08),
    ),
    ...(isCondo ? [] : [room('laundry', 1, 48, 1.3)]),
  ];
}

function detailsOf(home: DemoHome): Prisma.ListingUpdateInput {
  const seed = seedOf(home.id);
  const pick = <T>(salt: number, choices: T[]): T => choices[(seed >> salt) % choices.length]!;
  const some = (salt: number, feature: HomeFeature): HomeFeature[] =>
    (seed >> salt) % 2 === 0 ? [feature] : [];
  const isCondo = home.type === 'condo';
  const isHouse = home.type === 'single_family';
  const built = home.yearBuilt ?? 1995;
  const stories = isCondo ? 1 : home.type === 'townhouse' ? 2 : pick(1, [1, 2]);
  const garageSpaces = isCondo ? 1 : pick(2, [1, 2, 2]);
  const isOld = NOW - built > 20;
  const features: HomeFeature[] = [
    'hardwood',
    'tile_floor',
    'walk_in_closet',
    'refrigerator',
    'dishwasher',
    'microwave',
    'washer',
    'dryer',
    'central_air',
    'city_water',
    'city_sewer',
    pick(1, ['gas_range', 'electric_range']),
    pick(3, ['forced_air', 'heat_pump']),
    ...some(2, 'kitchen_island'),
    ...some(3, 'high_ceilings'),
    ...some(4, 'home_office'),
    ...some(5, 'natural_gas'),
    ...some(6, 'ev_charger'),
    ...(isCondo
      ? ([
          'assigned_parking',
          'elevator',
          'step_free_entry',
          'balcony',
          'stucco',
          'flat_roof',
          'hoa_water',
          'hoa_trash',
          'hoa_exterior',
          ...some(1, 'hoa_gym'),
          ...some(4, 'hoa_pool'),
          ...some(3, 'city_view'),
        ] as const)
      : ([
          'attached_garage',
          'driveway',
          'laundry_room',
          'patio',
          'fenced_yard',
          'shingle_roof',
          pick(4, ['wood_siding', 'brick', 'stucco', 'fiber_cement']),
          pick(5, ['crawl_space', 'slab_foundation']),
          ...some(1, 'fireplace'),
          ...some(6, 'solar_panels'),
          ...(isHouse ? [...some(3, 'pool'), ...some(2, 'garden')] : ['hoa_landscaping']),
        ] as HomeFeature[])),
  ];
  const renovatedYear = isOld ? NOW - pick(2, [2, 4, 7]) : null;
  const say = [
    `The home has ${stories === 1 ? 'a single level' : `${stories} levels`} with hardwood in the main rooms and tile in the kitchen and baths.`,
    renovatedYear ? `The kitchen and bathrooms were redone in ${renovatedYear}.` : null,
    isCondo
      ? 'One assigned parking space comes with the home, and an elevator serves every floor.'
      : `Out back, a patio opens to a fenced yard, and the garage fits ${garageSpaces} ${garageSpaces === 1 ? 'car' : 'cars'}.`,
  ].filter(Boolean);
  return {
    stories,
    garageSpaces: isCondo ? null : garageSpaces,
    renovatedYear,
    roofYear: isCondo ? null : isOld ? NOW - pick(3, [3, 6, 11]) : built,
    features: [...new Set(features)],
    rooms: roomsOf(home, stories, isCondo) satisfies HomeRoom[] as unknown as Prisma.InputJsonValue,
    description: `${home.description}\n\n${say.join(' ')}`,
  };
}

/** Thêm thông tin chi tiết cho nhà mẫu chưa có. Nhà đã sửa tay thì giữ nguyên. */
export async function fillDemoDetails(prisma: PrismaClient) {
  const homes = await prisma.listing.findMany({
    where: { source: 'demo', features: { isEmpty: true }, type: { not: 'land' } },
    select: {
      id: true,
      type: true,
      beds: true,
      sqft: true,
      yearBuilt: true,
      description: true,
    },
  });
  for (const home of homes) {
    await prisma.listing.update({ where: { id: home.id }, data: detailsOf(home) });
  }
  console.log(`Filled in the details of ${homes.length} demo homes.`);
}
