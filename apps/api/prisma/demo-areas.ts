import { suggestTimeZone } from '@homes/shared';
import type { PrismaClient, PropertyType } from '../src/generated/prisma/client';
import { weekendIn } from '../src/modules/listings/open-house-times';

/**
 * Nhà demo ở nhiều thành phố, để xem danh sách, bản đồ và trang khu vực lúc có nhiều dữ liệu. Chỉ thêm khi
 * chạy `prisma:seed:more`: bộ E2E dựa vào đúng số nhà của `prisma:seed`. Địa chỉ là tự đặt.
 */
interface Area {
  name: string;
  zip: string;
  latitude: number;
  longitude: number;
  streets: [string, string, string];
}

interface City {
  city: string;
  state: string;
  /** Giá mỗi foot vuông, để giá hợp với từng nơi. */
  sqftUsd: number;
  /** Số nhà ở mỗi khu, từ 1 tới 3. */
  perArea: 1 | 2 | 3;
  areas: Area[];
}

const area = (
  name: string,
  zip: string,
  latitude: number,
  longitude: number,
  ...streets: Area['streets']
): Area => ({ name, zip, latitude, longitude, streets });

const CITIES: City[] = [
  {
    city: 'San Jose',
    state: 'CA',
    sqftUsd: 780,
    perArea: 3,
    areas: [
      area('Rose Garden', '95126', 37.3325, -121.927, 'Naglee Ave', 'Dana Ave', 'Hester Ave'),
      area('Cambrian', '95124', 37.257, -121.92, 'Leigh Ave', 'Union Ave', 'Camden Ave'),
      area('Evergreen', '95148', 37.33, -121.79, 'Ruby Ave', 'Quimby Rd', 'Norwood Ave'),
      area('Berryessa', '95132', 37.399, -121.858, 'Piedmont Rd', 'Sierra Rd', 'Morrill Ave'),
    ],
  },
  {
    city: 'San Francisco',
    state: 'CA',
    sqftUsd: 1050,
    perArea: 3,
    areas: [
      area('Noe Valley', '94114', 37.7502, -122.4337, 'Sanchez St', 'Church St', 'Diamond St'),
      area('Inner Sunset', '94122', 37.7585, -122.468, 'Judah St', '9th Ave', 'Kirkham St'),
      area(
        'Bernal Heights',
        '94110',
        37.741,
        -122.4155,
        'Cortland Ave',
        'Folsom St',
        'Moultrie St',
      ),
      area('Pacific Heights', '94115', 37.7895, -122.437, 'Jackson St', 'Pine St', 'Steiner St'),
    ],
  },
  {
    city: 'Los Angeles',
    state: 'CA',
    sqftUsd: 820,
    perArea: 3,
    areas: [
      area(
        'Silver Lake',
        '90026',
        34.084,
        -118.27,
        'Micheltorena St',
        'Lucile Ave',
        'Griffith Park Blvd',
      ),
      area(
        'Mar Vista',
        '90066',
        34.0045,
        -118.4305,
        'Grand View Blvd',
        'Centinela Ave',
        'Barry Ave',
      ),
      area('Eagle Rock', '90041', 34.136, -118.209, 'Hill Dr', 'Yosemite Dr', 'Townsend Ave'),
      area(
        'Sherman Oaks',
        '91403',
        34.152,
        -118.459,
        'Valley Vista Blvd',
        'Kester Ave',
        'Noble Ave',
      ),
    ],
  },
  {
    city: 'San Diego',
    state: 'CA',
    sqftUsd: 720,
    perArea: 2,
    areas: [
      area('North Park', '92104', 32.7415, -117.1285, '30th St', 'Utah St', 'Myrtle Ave'),
      area('Clairemont', '92117', 32.825, -117.198, 'Clairemont Dr', 'Moraga Ave', 'Balboa Ave'),
      area('Kensington', '92116', 32.7645, -117.105, 'Marlborough Dr', 'Adams Ave', 'Edgeware Rd'),
    ],
  },
  {
    city: 'Sacramento',
    state: 'CA',
    sqftUsd: 380,
    perArea: 2,
    areas: [
      area('Midtown', '95816', 38.5725, -121.4675, 'Capitol Ave', 'P St', '25th St'),
      area('Land Park', '95818', 38.545, -121.499, 'Riverside Blvd', 'Land Park Dr', '11th Ave'),
      area('East Sacramento', '95819', 38.567, -121.439, 'M St', '46th St', 'Elvas Ave'),
    ],
  },
  {
    city: 'Austin',
    state: 'TX',
    sqftUsd: 430,
    perArea: 3,
    areas: [
      area('Hyde Park', '78751', 30.306, -97.7265, 'Duval St', 'Avenue G', 'E 43rd St'),
      area(
        'Travis Heights',
        '78704',
        30.243,
        -97.7415,
        'Travis Heights Blvd',
        'Annie St',
        'Kenwood Ave',
      ),
      area('Crestview', '78757', 30.342, -97.732, 'Woodrow Ave', 'Justin Ln', 'Arroyo Seco'),
      area('Circle C', '78739', 30.188, -97.885, 'La Crosse Ave', 'Spruce Canyon Dr', 'Bernia Dr'),
    ],
  },
  {
    city: 'Houston',
    state: 'TX',
    sqftUsd: 240,
    perArea: 3,
    areas: [
      area('The Heights', '77008', 29.798, -95.4105, 'Heights Blvd', 'Rutland St', 'Harvard St'),
      area('Montrose', '77006', 29.7425, -95.391, 'Hawthorne St', 'Westheimer Rd', 'Yoakum Blvd'),
      area('Bellaire', '77401', 29.704, -95.462, 'Evergreen St', 'Maple St', 'Holly St'),
    ],
  },
  {
    city: 'Dallas',
    state: 'TX',
    sqftUsd: 290,
    perArea: 2,
    areas: [
      area('Lakewood', '75214', 32.823, -96.752, 'Swiss Ave', 'Lakewood Blvd', 'Abrams Rd'),
      area('Bishop Arts', '75208', 32.748, -96.832, 'N Bishop Ave', 'W Davis St', 'Kessler Pkwy'),
      area('Uptown', '75204', 32.8015, -96.798, 'McKinney Ave', 'Hall St', 'Cole Ave'),
    ],
  },
  {
    city: 'San Antonio',
    state: 'TX',
    sqftUsd: 210,
    perArea: 2,
    areas: [
      area('King William', '78204', 29.412, -98.496, 'King William St', 'Madison St', 'Adams St'),
      area('Alamo Heights', '78209', 29.484, -98.464, 'Broadway', 'Cloverleaf Ave', 'Argyle Ave'),
    ],
  },
  {
    city: 'Seattle',
    state: 'WA',
    sqftUsd: 590,
    perArea: 3,
    areas: [
      area('Fremont', '98103', 47.663, -122.348, 'Fremont Ave N', 'Phinney Ave N', 'N 45th St'),
      area('Queen Anne', '98119', 47.638, -122.361, 'Queen Anne Ave N', 'W Galer St', '6th Ave W'),
      area('Beacon Hill', '98144', 47.579, -122.309, 'Beacon Ave S', '15th Ave S', 'S Lander St'),
      area(
        'West Seattle',
        '98116',
        47.564,
        -122.388,
        'California Ave SW',
        '44th Ave SW',
        'SW Genesee St',
      ),
    ],
  },
  {
    city: 'Tacoma',
    state: 'WA',
    sqftUsd: 330,
    perArea: 2,
    areas: [
      area('North Slope', '98403', 47.262, -122.458, 'N Yakima Ave', 'N I St', 'N 8th St'),
      area('Proctor', '98406', 47.267, -122.487, 'N Proctor St', 'N 26th St', 'N Alder St'),
    ],
  },
  {
    city: 'Portland',
    state: 'OR',
    sqftUsd: 340,
    perArea: 3,
    areas: [
      area('Alberta Arts', '97211', 45.56, -122.645, 'NE Alberta St', 'NE 24th Ave', 'NE Going St'),
      area(
        'Hawthorne',
        '97214',
        45.512,
        -122.633,
        'SE Hawthorne Blvd',
        'SE Lincoln St',
        'SE 32nd Ave',
      ),
      area('Sellwood', '97202', 45.466, -122.645, 'SE Tacoma St', 'SE 17th Ave', 'SE Umatilla St'),
    ],
  },
  {
    city: 'Denver',
    state: 'CO',
    sqftUsd: 390,
    perArea: 3,
    areas: [
      area('Highland', '80211', 39.762, -105.018, 'Tejon St', 'W 32nd Ave', 'Zuni St'),
      area(
        'Washington Park',
        '80209',
        39.703,
        -104.961,
        'S Gilpin St',
        'S Franklin St',
        'E Ohio Ave',
      ),
      area('Park Hill', '80207', 39.753, -104.92, 'Forest St', 'Kearney St', 'E 26th Ave'),
    ],
  },
  {
    city: 'Phoenix',
    state: 'AZ',
    sqftUsd: 290,
    perArea: 2,
    areas: [
      area(
        'Arcadia',
        '85018',
        33.496,
        -111.985,
        'E Lafayette Blvd',
        'N 44th St',
        'E Calle Redonda',
      ),
      area('Encanto', '85007', 33.473, -112.088, 'W Encanto Blvd', 'N 11th Ave', 'W Lynwood St'),
      area('Ahwatukee', '85044', 33.34, -111.99, 'E Ray Rd', 'S 44th St', 'E Warner Rd'),
    ],
  },
  {
    city: 'Las Vegas',
    state: 'NV',
    sqftUsd: 270,
    perArea: 2,
    areas: [
      area(
        'Summerlin',
        '89135',
        36.15,
        -115.33,
        'Town Center Dr',
        'Desert Marigold Ln',
        'Antelope Ridge Dr',
      ),
      area('Centennial Hills', '89149', 36.275, -115.27, 'Elkhorn Rd', 'Durango Dr', 'Farm Rd'),
    ],
  },
  {
    city: 'Chicago',
    state: 'IL',
    sqftUsd: 310,
    perArea: 3,
    areas: [
      area(
        'Lincoln Park',
        '60614',
        41.922,
        -87.65,
        'N Cleveland Ave',
        'W Belden Ave',
        'N Seminary Ave',
      ),
      area(
        'Logan Square',
        '60647',
        41.927,
        -87.704,
        'N Kedzie Blvd',
        'W Palmer St',
        'N Sawyer Ave',
      ),
      area('Hyde Park', '60615', 41.799, -87.594, 'S Harper Ave', 'E 53rd St', 'S Blackstone Ave'),
    ],
  },
  {
    city: 'Atlanta',
    state: 'GA',
    sqftUsd: 300,
    perArea: 2,
    areas: [
      area(
        'Inman Park',
        '30307',
        33.7575,
        -84.352,
        'Euclid Ave NE',
        'Edgewood Ave NE',
        'Elizabeth St NE',
      ),
      area(
        'Virginia-Highland',
        '30306',
        33.783,
        -84.354,
        'N Highland Ave NE',
        'Virginia Ave NE',
        'Lanier Blvd NE',
      ),
      area(
        'Grant Park',
        '30312',
        33.739,
        -84.373,
        'Cherokee Ave SE',
        'Grant St SE',
        'Ormond St SE',
      ),
    ],
  },
  {
    city: 'Nashville',
    state: 'TN',
    sqftUsd: 350,
    perArea: 2,
    areas: [
      area('East Nashville', '37206', 36.18, -86.744, 'Fatherland St', 'Holly St', 'Eastland Ave'),
      area('12 South', '37204', 36.122, -86.79, '12th Ave S', 'Lealand Ln', 'Sweetbriar Ave'),
    ],
  },
  {
    city: 'Raleigh',
    state: 'NC',
    sqftUsd: 270,
    perArea: 2,
    areas: [
      area(
        'Five Points',
        '27608',
        35.803,
        -78.645,
        'Glenwood Ave',
        'Whitaker Mill Rd',
        'Bickett Blvd',
      ),
      area('North Hills', '27609', 35.842, -78.638, 'Lassiter Mill Rd', 'Rowan St', 'Dartmouth Rd'),
    ],
  },
  {
    city: 'Miami',
    state: 'FL',
    sqftUsd: 560,
    perArea: 3,
    areas: [
      area('Little Havana', '33135', 25.767, -80.232, 'SW 8th St', 'SW 22nd Ave', 'NW 5th St'),
      area('Coconut Grove', '33133', 25.735, -80.241, 'Tigertail Ave', 'Matilda St', 'Virginia St'),
      area('Wynwood', '33127', 25.805, -80.202, 'NW 2nd Ave', 'NW 29th St', 'NW 36th St'),
    ],
  },
  {
    city: 'Orlando',
    state: 'FL',
    sqftUsd: 260,
    perArea: 2,
    areas: [
      area('College Park', '32804', 28.571, -81.39, 'Edgewater Dr', 'Princeton St', 'Yates St'),
      area(
        'Lake Nona',
        '32827',
        28.39,
        -81.255,
        'Tavistock Lakes Blvd',
        'Laureate Blvd',
        'Upper Harden Ave',
      ),
    ],
  },
  {
    city: 'Tampa',
    state: 'FL',
    sqftUsd: 330,
    perArea: 2,
    areas: [
      area('Hyde Park', '33606', 27.937, -82.474, 'S Orleans Ave', 'W Swann Ave', 'S Oregon Ave'),
      area(
        'Seminole Heights',
        '33603',
        27.99,
        -82.459,
        'N Central Ave',
        'E Hanna Ave',
        'N Branch Ave',
      ),
    ],
  },
  {
    city: 'Boston',
    state: 'MA',
    sqftUsd: 790,
    perArea: 2,
    areas: [
      area('South End', '02118', 42.342, -71.073, 'Tremont St', 'Shawmut Ave', 'W Newton St'),
      area('Jamaica Plain', '02130', 42.311, -71.111, 'Centre St', 'Green St', 'Chestnut Ave'),
      area('Dorchester', '02124', 42.289, -71.069, 'Melville Ave', 'Ashmont St', 'Washington St'),
    ],
  },
  {
    city: 'Brooklyn',
    state: 'NY',
    sqftUsd: 920,
    perArea: 3,
    areas: [
      area('Park Slope', '11215', 40.6685, -73.982, '7th Ave', 'Garfield Pl', '4th St'),
      area('Bay Ridge', '11209', 40.627, -74.027, 'Ridge Blvd', '76th St', '3rd Ave'),
      area('Bedford-Stuyvesant', '11216', 40.683, -73.945, 'Macon St', 'Halsey St', 'Hancock St'),
    ],
  },
];

const HOUSES = [
  '1600596542815-ffad4c1539a9',
  '1600585154340-be6161a56a0c',
  '1583608205776-bfd35f0d9f83',
  '1600566753190-17f0baa2a6c3',
  '1605276374104-dee2a0ed3cd6',
  '1600047509807-ba8f99d2cdde',
  '1572120360610-d971b9d7767c',
  '1613490493576-7fde63acd811',
  '1598228723793-52759bba239c',
  '1576941089067-2de3c901e126',
  '1613977257363-707ba9348227',
  '1592595896551-12b371d546d5',
  '1582268611958-ebfd161ef9cf',
  '1523217582562-09d0def993a6',
  '1599809275671-b5942cabc7a2',
  '1549517045-bc93de075e53',
  '1625602812206-5ec545ca1231',
  '1580587771525-78b9dba3b914',
  '1475855581690-80accde3ae2b',
  '1558036117-15d82a90b9b1',
  '1416331108676-a22ccb276e35',
  '1449844908441-8829872d2607',
];
const TOWNHOUSES = [
  '1567496898669-ee935f5f647a',
  '1628624747186-a941c476b7ef',
  '1494526585095-c41746248156',
  '1605146769289-440113cc3d00',
  '1600585154526-990dced4db0d',
];
const CONDOS = [
  '1545324418-cc1a3fa10c00',
  '1515263487990-61b07816b324',
  '1574362848149-11496d93a7c7',
  '1512915922686-57c11dde9b6b',
  '1460317442991-0ec209397118',
  '1567684014761-b65e2e59b9eb',
  '1448630360428-65456885c650',
];
const ROOMS = [
  '1600607687939-ce8a6c25118c',
  '1484154218962-a197022b5858',
  '1616594039964-ae9021a400a0',
  '1560448204-e02f11c3d0e2',
  '1505691938895-1758d7feb511',
  '1600210492486-724fe5c67fb0',
  '1560185007-cde436f6a4d0',
  '1522708323590-d24dbb6b0267',
  '1586023492125-27b2c045efd7',
  '1493809842364-78817add7ffb',
  '1502672260266-1c1ef2d93688',
  '1507089947368-19c1da9775ae',
  '1592928302636-c83cf1e1c887',
  '1501183638710-841dd1904471',
];

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const TYPES: PropertyType[] = [
  'single_family',
  'condo',
  'single_family',
  'townhouse',
  'single_family',
];
const at = <T>(list: readonly T[], index: number): T => list[index % list.length]!;
/** Số cố định trong [0, 1) theo thứ tự, để chạy lại vẫn ra đúng căn nhà đó. */
const spread = (index: number, salt: number) => (((index * 0.618 + salt * 0.377) % 1) + 1) % 1;

function photosFor(type: PropertyType, index: number): string[] {
  const room = (offset: number) => at(ROOMS, index * 3 + offset);
  if (type === 'single_family') return [at(HOUSES, index), room(0), room(1), room(2)];
  // Cứ năm căn mới có một căn hộ và một nhà liền kề, nên đếm theo từng năm căn để dùng hết ảnh.
  const front = at(type === 'condo' ? CONDOS : TOWNHOUSES, Math.floor(index / TYPES.length));
  return [front, room(0), room(1)];
}

function homesOf() {
  const plans = CITIES.flatMap((city) =>
    city.areas.flatMap((spot) =>
      spot.streets.slice(0, city.perArea).map((street) => ({ city, spot, street })),
    ),
  );
  return plans.map(({ city: { city, state, sqftUsd }, spot, street }, index) => {
    const type = at(TYPES, index);
    const isCondo = type === 'condo';
    const beds = isCondo ? 1 + (index % 3) : 2 + (index % 4);
    const sqft = Math.round((isCondo ? 380 : 620) + beds * 390 + spread(index, 1) * 420);
    const number = 100 + Math.floor(spread(index, 2) * 2800);
    return {
      externalId: `demo-more-${spot.zip}-${street.replace(/\W+/g, '-').toLowerCase()}`,
      addressLine: `${number} ${street}${isCondo ? ` Unit ${1 + (index % 24)}` : ''}`,
      city,
      state,
      postalCode: spot.zip,
      latitude: spot.latitude + (spread(index, 3) - 0.5) * 0.012,
      longitude: spot.longitude + (spread(index, 5) - 0.5) * 0.012,
      priceUsd: Math.round((sqft * sqftUsd * (0.85 + spread(index, 7) * 0.4)) / 5000) * 5000,
      beds,
      baths: Math.max(1, beds - 1 + (index % 2) * 0.5),
      sqft,
      type,
      yearBuilt: 1925 + Math.floor(spread(index, 11) * 98),
      status: index % 13 === 12 ? ('pending' as const) : ('active' as const),
      description: `Demo listing in ${spot.name}, ${city}. Light-filled rooms, storage in every bedroom and a short walk to shops and parks.`,
      ...(type === 'single_family'
        ? { lotSqft: sqft * 3 }
        : { hoaMonthlyUsd: 180 + Math.floor(spread(index, 13) * 40) * 10 }),
    };
  });
}

const FIRST = [
  'Maria',
  'James',
  'Wei',
  'Olivia',
  'Ahmed',
  'Grace',
  'Minh',
  'Sofia',
  'Daniel',
  'Priya',
  'Jin',
];
const LAST = ['Lopez', 'Carter', 'Chen', 'Brooks', 'Hassan', 'Reyes', 'Tran', 'Rossi', 'Kim'];
const ASKS = [
  'Is this home still for sale? I can visit this weekend.',
  'Could you tell me more about the roof and the heating?',
  'We are moving in the spring. Is the price open to an offer?',
  'How old is the kitchen, and are there other offers?',
];
const OUTCOMES = [
  'bought',
  'price',
  'bought_elsewhere',
  'bought',
  'financing',
  'no_reply',
] as const;
const CLIENTS = 72;
const SELLERS = 16;

/** Khách, chủ nhà và lượt xem mẫu trong 12 tuần, để trang Overview có số mà xem. Tên và email là tự đặt. */
async function seedClients(prisma: PrismaClient, agentIds: string[], brokerageId: string) {
  const homes = await prisma.listing.findMany({
    where: { source: 'demo', externalId: { startsWith: 'demo-more-' } },
    orderBy: { externalId: 'asc' },
    select: { id: true, agentId: true },
  });
  const now = Date.now();
  // Nhiều khách dần về gần đây. Bốn người mới nhất chưa được trả lời.
  const sentAt = (index: number, total: number) =>
    new Date(now - (0.1 + (index / total) ** 1.4 * 82) * DAY_MS);
  const nameOf = (index: number) => `${at(FIRST, index)} ${at(LAST, index)}`;
  for (let index = 0; index < CLIENTS; index++) {
    const agentId = at([agentIds[0]!, agentIds[1]!, agentIds[0]!, agentIds[2]!], index);
    const home = at(
      homes.filter((one) => one.agentId === agentId),
      index * 5,
    );
    const createdAt = sentAt(index, CLIENTS);
    const isNew = index < 4;
    const isClosed = !isNew && index > 14 && index % 3 === 0;
    const hasTour = !isNew && index % 5 < 2;
    // Buổi hẹn của khách mới nằm trong tuần tới, của khách cũ thì đã qua. 18 giờ UTC là ban ngày ở Mỹ.
    const tourDay = new Date(+createdAt + (index < 14 ? 6 : 4) * DAY_MS).toISOString().slice(0, 10);
    const id = `demo-lead-${index + 1}`;
    await prisma.lead.upsert({
      where: { id },
      update: {},
      create: {
        id,
        listingId: home.id,
        brokerageId,
        assignedAgentId: agentId,
        name: nameOf(index),
        email: `demo.client${index + 1}@example.com`,
        message: at(ASKS, index),
        createdAt,
        status: isNew ? 'new' : isClosed ? 'closed' : 'contacted',
        ...(isNew
          ? {}
          : { firstRepliedAt: new Date(+createdAt + (8 + spread(index, 3) * 170) * 60_000) }),
        ...(isClosed
          ? {
              outcome: at(OUTCOMES, index / 3),
              closedAt: new Date(Math.min(now, +createdAt + 12 * DAY_MS)),
            }
          : {}),
        ...(hasTour
          ? {
              tourDate: new Date(tourDay),
              tourPart: 'morning',
              tourStartsAt: new Date(`${tourDay}T18:00:00Z`),
              tourTimeZone: 'America/Los_Angeles',
              tourReply: 'accepted',
            }
          : {}),
      },
    });
  }
  for (let index = 0; index < SELLERS; index++) {
    const id = `demo-seller-${index + 1}`;
    const createdAt = sentAt(index + 0.5, SELLERS);
    await prisma.sellerRequest.upsert({
      where: { id },
      update: {},
      create: {
        id,
        brokerageId,
        assignedAgentId: at(agentIds, index),
        address: `${210 + index * 37} ${at(['Oak St', 'Maple Ave', 'Cedar Ln', 'Lake Dr'], index)}, San Jose, CA`,
        // 555-01xx là dải số để làm ví dụ, không ai dùng.
        phone: `+140855501${String(10 + index)}`,
        consentText: 'Demo data',
        consentAt: createdAt,
        consentIp: '127.0.0.1',
        createdAt,
        status: index === 0 ? 'new' : index % 4 === 3 ? 'closed' : 'contacted',
      },
    });
  }
  const today = new Date(now).toISOString().slice(0, 10);
  await prisma.listingViewDay.createMany({
    skipDuplicates: true,
    data: homes.flatMap(({ id }, home) =>
      Array.from({ length: 82 }, (_, ago) => ({
        listingId: id,
        day: new Date(+new Date(today) - ago * DAY_MS),
        // Cuối tuần đông hơn, và tăng dần về gần đây.
        count: Math.round(
          spread(home * 7 + ago * 3, 19) * (ago % 7 < 2 ? 5 : 3) * (1.3 - ago / 110),
        ),
      })).filter(({ count }) => count > 0),
    ),
  });
}

export async function seedMoreAreas(
  prisma: PrismaClient,
  { agentIds, brokerage }: { agentIds: string[]; brokerage: { id: string; name: string } },
  photoUrl: (id: string) => string,
) {
  const homes = homesOf();
  const states = [...new Set(CITIES.map(({ state }) => state))];
  for (const [index, home] of homes.entries()) {
    const now = Date.now();
    // Ngày đăng trải đều ba tháng; căn đã giảm giá thì đăng ít nhất hai tuần trước.
    const isCut = index % 6 === 3;
    const listedAt = new Date(
      now - (1 + Math.floor(spread(index, 17) * 75) + (isCut ? 14 : 0)) * DAY_MS,
    );
    const cutAt = new Date(now - (1 + (index % 9)) * DAY_MS);
    const firstPriceUsd = home.priceUsd + (isCut ? Math.round(home.priceUsd / 100_000) * 5000 : 0);
    const timeZone = suggestTimeZone(home.state);
    // Chủ nhật này, từ 1 tới 4 giờ chiều.
    const endsAt = new Date(+weekendIn(timeZone).to - 8 * HOUR_MS);
    const hasOpenHouse = index % 7 === 2 && home.status === 'active' && +endsAt > now;
    const photos = photosFor(home.type, index).map((id, position) => ({
      url: photoUrl(`photo-${id}`),
      alt: `${home.addressLine}, photo ${position + 1}`,
      width: 1200,
      height: 800,
      position,
    }));
    await prisma.listing.upsert({
      where: { source_externalId: { source: 'demo', externalId: home.externalId } },
      // Chạy lại thì chỉ đổi ảnh: giá và trạng thái có thể đã sửa tay để thử.
      update: { photos: { deleteMany: {}, create: photos } },
      create: {
        ...home,
        source: 'demo',
        agentId: at(agentIds, states.indexOf(home.state)),
        brokerageId: brokerage.id,
        listingBrokerageName: brokerage.name,
        propertyTaxYearlyUsd: Math.round(home.priceUsd * 0.011),
        listedAt,
        photos: { create: photos },
        priceEvents: {
          create: [
            { priceUsd: firstPriceUsd, status: 'active', createdAt: listedAt },
            ...(isCut
              ? [
                  {
                    priceUsd: home.priceUsd,
                    previousPriceUsd: firstPriceUsd,
                    status: 'active' as const,
                    createdAt: cutAt,
                  },
                ]
              : []),
          ],
        },
        ...(hasOpenHouse
          ? {
              openHouses: {
                create: { startsAt: new Date(+endsAt - 3 * HOUR_MS), endsAt, timeZone },
              },
            }
          : {}),
      },
    });
  }
  await seedClients(prisma, agentIds, brokerage.id);
  console.log(`Seeded ${homes.length} more demo listings in ${CITIES.length} cities.`);
}
