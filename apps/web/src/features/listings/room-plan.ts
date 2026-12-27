import type { HomeRoom, RoomKind } from '@homes/shared';

/** Nét vẽ, tính bằng foot từ góc trên bên trái của món đồ. */
export type Piece =
  | { shape: 'box'; x: number; y: number; width: number; height: number; radius: number }
  | { shape: 'disc'; x: number; y: number; radius: number };

/** Một món đồ trong phòng. Đồ dùng cỡ phổ biến ở Mỹ, để khách thấy phòng đặt vừa những gì. */
export interface Furniture {
  x: number;
  y: number;
  width: number;
  height: number;
  pieces: Piece[];
}

interface Floor {
  /** Cạnh dài nằm ngang. */
  long: number;
  short: number;
  hasIsland: boolean;
}

const box = (x: number, y: number, width: number, height: number, radius = 0.15): Piece => ({
  shape: 'box',
  x,
  y,
  width,
  height,
  radius,
});
const disc = (x: number, y: number, radius: number): Piece => ({ shape: 'disc', x, y, radius });
const place = (
  x: number,
  y: number,
  width: number,
  height: number,
  pieces: Piece[],
): Furniture => ({ x, y, width, height, pieces });

const KING = 6.3;
const QUEEN = 5;
const TWIN = 3.2;
const BED_LENGTH = 6.7;
/** Lối đi hai bên giường và ở cuối giường. */
const BESIDE_BED = 2;
const BEYOND_BED = 2.4;
const NIGHTSTAND = 1.6;

/** Đầu giường dựa tường bên trái. */
function bed(width: number): Piece[] {
  const pillows = width > TWIN ? 2 : 1;
  const gap = 0.3;
  const pillow = (width - gap * (pillows + 1)) / pillows;
  return [
    box(0, 0, BED_LENGTH, width, 0.3),
    ...Array.from({ length: pillows }, (_, index) =>
      box(0.35, gap + index * (pillow + gap), 1.3, pillow, 0.3),
    ),
    box(2.1, 0, BED_LENGTH - 2.1, width, 0.3),
  ];
}

function bedroom({ long, short }: Floor, sizes: number[]): Furniture[] {
  if (long < BED_LENGTH + BEYOND_BED) return [];
  const width = sizes.find((size) => short >= size + BESIDE_BED * 2);
  // Phòng hẹp: giường đơn kê sát góc.
  if (!width) return short >= TWIN + BESIDE_BED ? [place(0, 0, BED_LENGTH, TWIN, bed(TWIN))] : [];
  const top = (short - width) / 2;
  const stand = [box(0, 0, NIGHTSTAND, NIGHTSTAND), disc(NIGHTSTAND / 2, NIGHTSTAND / 2, 0.45)];
  return [
    place(0, top, BED_LENGTH, width, bed(width)),
    place(0, top - NIGHTSTAND - 0.2, NIGHTSTAND, NIGHTSTAND, stand),
    place(0, top + width + 0.2, NIGHTSTAND, NIGHTSTAND, stand),
  ];
}

const SOFA = { width: 7, height: 3 };
const TABLE = { width: 4, height: 2 };
const ARMCHAIR = 2.75;
/** Chừa để đi giữa ghế và bàn. */
const LEG_ROOM = 1.5;

/** Ghế dài dựa tường dưới, bàn thấp ở trước. `facing` là món đặt đối diện. */
function lounge({ long, short }: Floor, facing: 'armchairs' | 'console'): Furniture[] {
  if (long < SOFA.width + 1 || short < SOFA.height + LEG_ROOM + TABLE.height + 1) return [];
  const middle = long / 2;
  const sofaTop = short - SOFA.height - 0.4;
  const tableTop = sofaTop - LEG_ROOM - TABLE.height;
  const seat = (SOFA.width - 1.2) / 2;
  const chairTop = tableTop - LEG_ROOM - ARMCHAIR;
  const armchair = [
    box(0, 0, ARMCHAIR, ARMCHAIR, 0.4),
    box(0.5, 0.75, ARMCHAIR - 1, ARMCHAIR - 0.75, 0.3),
  ];
  const across =
    facing === 'console'
      ? tableTop >= 4 && long >= 7
        ? [place(middle - 3, 0.2, 6, 1.4, [box(0, 0, 6, 1.4), box(1, 0.45, 4, 0.35, 0.1)])]
        : []
      : chairTop >= 0.3
        ? [
            place(middle - 3.5, chairTop, ARMCHAIR, ARMCHAIR, armchair),
            place(middle + 0.75, chairTop, ARMCHAIR, ARMCHAIR, armchair),
          ]
        : [];
  return [
    place(middle - SOFA.width / 2, sofaTop, SOFA.width, SOFA.height, [
      box(0, 0, SOFA.width, SOFA.height, 0.5),
      box(0.6, 0, seat, 2.2, 0.3),
      box(0.6 + seat, 0, seat, 2.2, 0.3),
    ]),
    place(middle - TABLE.width / 2, tableTop, TABLE.width, TABLE.height, [
      box(0, 0, TABLE.width, TABLE.height, 0.3),
    ]),
    ...across,
  ];
}

const CHAIR = 1.5;
/** Ghế đẩy vào gầm bàn, chỉ nhô ra chừng này. */
const CHAIR_OUT = 1;
const AROUND_TABLE = 1.8;

function dining({ long, short }: Floor): Furniture[] {
  const set = [
    { length: 6.5, depth: 3.3, hasEnds: true },
    { length: 4, depth: 3, hasEnds: false },
  ].find(
    ({ length, depth, hasEnds }) =>
      long >= length + (hasEnds ? CHAIR_OUT * 2 : 0) + AROUND_TABLE * 2 &&
      short >= depth + CHAIR_OUT * 2 + AROUND_TABLE * 2,
  );
  if (!set) return [];
  const { length, depth, hasEnds } = set;
  const side = hasEnds ? CHAIR_OUT : 0;
  const width = length + side * 2;
  const height = depth + CHAIR_OUT * 2;
  const along = [0.27, 0.73].map((part) => side + length * part - CHAIR / 2);
  return [
    place((long - width) / 2, (short - height) / 2, width, height, [
      ...along.flatMap((x) => [
        box(x, 0, CHAIR, CHAIR, 0.3),
        box(x, height - CHAIR, CHAIR, CHAIR, 0.3),
      ]),
      ...(hasEnds
        ? [
            box(0, (height - CHAIR) / 2, CHAIR, CHAIR, 0.3),
            box(width - CHAIR, (height - CHAIR) / 2, CHAIR, CHAIR, 0.3),
          ]
        : []),
      box(side, CHAIR_OUT, length, depth, 0.3),
    ]),
  ];
}

const COUNTER = 2.1;
const FRIDGE = { width: 3, height: 2.6 };
/** Khoảng đứng nấu giữa bếp và đảo bếp. */
const COOK_ROOM = 3.5;

function kitchen({ long, short, hasIsland }: Floor): Furniture[] {
  if (long < 9 || short < FRIDGE.height + 3) return [];
  const run = long - FRIDGE.width;
  const sink = Math.max(1.5, run * 0.3);
  const range = run - Math.max(1.5, run * 0.2);
  const islandTop = COUNTER + COOK_ROOM;
  const islandWidth = Math.min(7, long - 6);
  const stools = Math.floor(islandWidth / 2.2);
  return [
    place(0, 0, FRIDGE.width, FRIDGE.height, [
      box(0, 0, FRIDGE.width, FRIDGE.height),
      box(0, FRIDGE.height - 0.35, FRIDGE.width, 0.35, 0.1),
    ]),
    place(FRIDGE.width, 0, run, COUNTER, [
      box(0, 0, run, COUNTER, 0),
      box(sink - 1.25, 0.45, 2.5, 1.3, 0.25),
      ...[-0.55, 0.55].flatMap((x) => [disc(range + x, 0.6, 0.35), disc(range + x, 1.5, 0.35)]),
    ]),
    ...(hasIsland && islandWidth >= 4 && short >= islandTop + 2.5 + 0.8 + 2
      ? [
          place((long - islandWidth) / 2, islandTop, islandWidth, 3.3, [
            ...Array.from({ length: stools }, (_, index) =>
              disc((islandWidth * (index + 0.5)) / stools, 2.6, 0.65),
            ),
            box(0, 0, islandWidth, 2.5, 0.2),
          ]),
        ]
      : []),
  ];
}

function bathroom({ long, short }: Floor): Furniture[] {
  const tub = { width: 2.6, height: 5 };
  if (short < tub.height || long < 5) return [];
  const pieces = [
    place(0, 0, tub.width, tub.height, [
      box(0, 0, tub.width, tub.height),
      box(0.3, 0.3, tub.width - 0.6, tub.height - 0.6, 0.9),
    ]),
    place(3.3, 0, 1.5, 2.3, [box(0, 0, 1.5, 0.7), disc(0.75, 1.5, 0.7)]),
  ];
  const vanity = place(5.6, 0, 2.6, 1.8, [box(0, 0, 2.6, 1.8), disc(1.3, 0.95, 0.55)]);
  return long >= vanity.x + vanity.width ? [...pieces, vanity] : pieces;
}

function office({ long, short }: Floor): Furniture[] {
  if (long < 6 || short < 6) return [];
  const desk = place(long / 2 - 2.5, 0.2, 5, 3.9, [
    disc(2.5, 3, 0.9),
    box(0, 0, 5, 2.5),
    box(1.6, 0.35, 1.8, 0.35, 0.1),
  ]);
  const shelf = place(long / 2 - 2.5, short - 1.2, 5, 1, [
    box(0, 0, 5, 1, 0),
    box(0, 0, 2.5, 1, 0),
  ]);
  return short >= 8.5 ? [desk, shelf] : [desk];
}

function laundry({ long, short }: Floor): Furniture[] {
  if (long < 5 || short < 4.5) return [];
  return [0.2, 2.6].map((x) =>
    place(x, 0.2, 2.25, 2.4, [box(0, 0, 2.25, 2.4), disc(1.125, 1.35, 0.75)]),
  );
}

const CAR = { length: 15.5, width: 6 };
const MAX_CARS = 4;

function garage({ long, short }: Floor): Furniture[] {
  const fits = (deep: number, wide: number) =>
    deep >= CAR.length + 1 ? Math.min(MAX_CARS, Math.floor((wide - 1) / (CAR.width + 2))) : 0;
  const [across, along] = [fits(short, long), fits(long, short)];
  const isUpright = across > along;
  const count = Math.max(across, along);
  const lane = (isUpright ? long : short) / Math.max(count, 1);
  const turn = (x: number, y: number, width: number, height: number, radius: number) =>
    isUpright ? box(y, x, height, width, radius) : box(x, y, width, height, radius);
  return Array.from({ length: count }, (_, index) => {
    const start = ((isUpright ? short : long) - CAR.length) / 2;
    const offset = lane * (index + 0.5) - CAR.width / 2;
    const pieces = [
      turn(0, 0, CAR.length, CAR.width, 1.4),
      turn(4.4, 0.6, 8, CAR.width - 1.2, 0.9),
      turn(6, 0.9, 4.6, CAR.width - 1.8, 0.4),
    ];
    return isUpright
      ? place(offset, start, CAR.width, CAR.length, pieces)
      : place(start, offset, CAR.length, CAR.width, pieces);
  });
}

const LAYOUTS: Record<RoomKind, (floor: Floor) => Furniture[]> = {
  living_room: (floor) => lounge(floor, 'armchairs'),
  family_room: (floor) => lounge(floor, 'console'),
  dining_room: dining,
  kitchen,
  primary_bedroom: (floor) => bedroom(floor, [KING, QUEEN]),
  bedroom: (floor) => bedroom(floor, [QUEEN]),
  bathroom,
  office,
  laundry,
  garage,
  other: () => [],
};

/** Bản vẽ một phòng: cạnh dài nằm ngang, đồ đạc chỉ vẽ khi đặt vừa và còn lối đi. */
export function roomPlan(room: Pick<HomeRoom, 'kind' | 'widthFt' | 'lengthFt'>, hasIsland = false) {
  const long = Math.max(room.widthFt, room.lengthFt);
  const short = Math.min(room.widthFt, room.lengthFt);
  return { long, short, furniture: LAYOUTS[room.kind]({ long, short, hasIsland }) };
}

/** Số đo kiểu bản vẽ: 14.5 thành 14′ 6″. */
export function feetAndInches(feet: number) {
  const inches = Math.round(feet * 12);
  const rest = inches % 12;
  return rest === 0 ? `${inches / 12}′` : `${Math.floor(inches / 12)}′ ${rest}″`;
}
