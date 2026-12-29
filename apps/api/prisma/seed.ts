import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash, verify } from 'argon2';
import { suggestTimeZone } from '@homes/shared';
import { PrismaClient, type PropertyType } from '../src/generated/prisma/client';
import { weekendIn } from '../src/modules/listings/open-house-times';
import { seedMoreAreas } from './demo-areas';
import { fillDemoDetails } from './demo-details';
import { seedPassword } from './seed-password';

/**
 * Dữ liệu demo cho môi trường dev và E2E. Chạy lại an toàn (upsert theo khoá tự nhiên).
 * Ảnh dùng Unsplash để có hình ngay; thay bằng ảnh thật khi có nguồn dữ liệu.
 * Tài khoản demo: agent@example.com, manager@example.com (quản lý công ty),
 * admin@example.com (hỗ trợ hệ thống) và buyer@example.com. Mật khẩu ở `seed-password.ts`.
 */
const PHOTOS = [
  'photo-1568605114967-8130f3a36994',
  'photo-1570129477492-45c003edd2be',
  'photo-1480074568708-e7b720bb3f09',
  'photo-1564013799919-ab600027ffc6',
  'photo-1512917774080-9991f1c4c750',
];
const photoUrl = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=70`;

interface Demo {
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  priceUsd: number;
  beds: number;
  baths: number;
  sqft: number;
  type: PropertyType;
}

const DEMOS: Demo[] = [
  {
    addressLine: '123 Willow Glen Way',
    city: 'San Jose',
    state: 'CA',
    postalCode: '95125',
    latitude: 37.3007,
    longitude: -121.8995,
    priceUsd: 1_450_000,
    beds: 4,
    baths: 3,
    sqft: 2150,
    type: 'single_family',
  },
  {
    addressLine: '88 Almaden Ct',
    city: 'San Jose',
    state: 'CA',
    postalCode: '95118',
    latitude: 37.2538,
    longitude: -121.8888,
    priceUsd: 1_120_000,
    beds: 3,
    baths: 2,
    sqft: 1620,
    type: 'townhouse',
  },
  {
    addressLine: '410 S 1st St Unit 12',
    city: 'San Jose',
    state: 'CA',
    postalCode: '95113',
    latitude: 37.3297,
    longitude: -121.8895,
    priceUsd: 689_000,
    beds: 2,
    baths: 2,
    sqft: 1050,
    type: 'condo',
  },
  {
    addressLine: '2201 Barton Springs Rd',
    city: 'Austin',
    state: 'TX',
    postalCode: '78704',
    latitude: 30.2635,
    longitude: -97.7706,
    priceUsd: 825_000,
    beds: 3,
    baths: 2.5,
    sqft: 1880,
    type: 'single_family',
  },
  {
    addressLine: '701 E 6th St Unit 5',
    city: 'Austin',
    state: 'TX',
    postalCode: '78701',
    latitude: 30.2654,
    longitude: -97.7378,
    priceUsd: 540_000,
    beds: 1,
    baths: 1,
    sqft: 820,
    type: 'condo',
  },
  {
    addressLine: '9 Mueller Loop',
    city: 'Austin',
    state: 'TX',
    postalCode: '78723',
    latitude: 30.3013,
    longitude: -97.7036,
    priceUsd: 710_000,
    beds: 3,
    baths: 2,
    sqft: 1710,
    type: 'townhouse',
  },
  {
    addressLine: '1520 Capitol Hill Ave',
    city: 'Seattle',
    state: 'WA',
    postalCode: '98122',
    latitude: 47.6143,
    longitude: -122.3172,
    priceUsd: 975_000,
    beds: 3,
    baths: 2,
    sqft: 1740,
    type: 'single_family',
  },
  {
    addressLine: '300 Pine St Unit 21',
    city: 'Seattle',
    state: 'WA',
    postalCode: '98101',
    latitude: 47.6114,
    longitude: -122.3358,
    priceUsd: 615_000,
    beds: 2,
    baths: 1.5,
    sqft: 980,
    type: 'condo',
  },
  {
    addressLine: '45 Ballard Ave',
    city: 'Seattle',
    state: 'WA',
    postalCode: '98107',
    latitude: 47.6687,
    longitude: -122.3841,
    priceUsd: 1_280_000,
    beds: 4,
    baths: 3,
    sqft: 2400,
    type: 'single_family',
  },
  {
    addressLine: '1000 Brickell Ave Unit 3204',
    city: 'Miami',
    state: 'FL',
    postalCode: '33131',
    latitude: 25.7596,
    longitude: -80.1917,
    priceUsd: 899_000,
    beds: 2,
    baths: 2,
    sqft: 1320,
    type: 'condo',
  },
  {
    addressLine: '77 Coral Way',
    city: 'Miami',
    state: 'FL',
    postalCode: '33145',
    latitude: 25.7491,
    longitude: -80.2434,
    priceUsd: 760_000,
    beds: 3,
    baths: 2,
    sqft: 1560,
    type: 'single_family',
  },
  {
    addressLine: '15 Palm Island Dr',
    city: 'Miami',
    state: 'FL',
    postalCode: '33139',
    latitude: 25.7907,
    longitude: -80.1432,
    priceUsd: 2_450_000,
    beds: 5,
    baths: 4.5,
    sqft: 3900,
    type: 'single_family',
  },
];

/** Hồ sơ mẫu: tên, số giấy phép và lời giới thiệu đều không có thật. */
const DEMO_AGENTS = [
  {
    email: 'agent@example.com',
    displayName: 'Demo Agent',
    licenseNumber: 'DEMO-1001',
    photo: 'photo-1560250097-0b93528c311a',
    bio: 'Sample profile. Works with buyers and sellers in San Jose and Miami.',
  },
  {
    email: 'agent2@example.com',
    displayName: 'Sample Agent',
    licenseNumber: 'DEMO-1002',
    photo: 'photo-1573496359142-b8d87734a5a2',
    bio: 'Sample profile. Condos and townhouses in Austin.',
  },
  {
    email: 'agent3@example.com',
    displayName: 'Test Agent',
    licenseNumber: 'DEMO-1003',
    photo: 'photo-1580489944761-15a19d654956',
    bio: 'Sample profile. First-time buyers in Seattle.',
  },
];

async function main() {
  const plainPassword = seedPassword(process.env);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const agentIds: string[] = [];
    const password = await hash(plainPassword);
    const brokerage = await prisma.brokerage.upsert({
      where: { id: 'demo-brokerage' },
      update: { licenseState: 'CA' },
      create: {
        id: 'demo-brokerage',
        name: 'Demo Realty',
        licenseNumber: 'DEMO-0001',
        licenseState: 'CA',
      },
    });
    const agent = await prisma.user.upsert({
      where: { email: 'agent@example.com' },
      update: {},
      create: {
        email: 'agent@example.com',
        emailVerified: true,
        displayName: 'Demo Agent',
        role: 'AGENT',
        brokerageId: brokerage.id,
      },
    });
    for (const { email, displayName, licenseNumber, photo, bio } of DEMO_AGENTS) {
      const { id: userId } = await prisma.user.upsert({
        where: { email },
        update: { licenseNumber },
        create: {
          email,
          emailVerified: true,
          displayName,
          licenseNumber,
          role: 'AGENT',
          brokerageId: brokerage.id,
        },
      });
      agentIds.push(userId);
      await prisma.agentProfile.upsert({
        where: { userId },
        update: {},
        create: { userId, bio, photoUrl: photoUrl(photo), isPublished: true },
      });
    }
    await prisma.user.upsert({
      where: { email: 'manager@example.com' },
      update: {},
      create: {
        email: 'manager@example.com',
        emailVerified: true,
        displayName: 'Demo Manager',
        role: 'BROKER_ADMIN',
        brokerageId: brokerage.id,
      },
    });
    await prisma.user.upsert({
      where: { email: 'buyer@example.com' },
      update: {},
      create: {
        email: 'buyer@example.com',
        emailVerified: true,
        displayName: 'Demo Buyer',
        role: 'BUYER',
      },
    });
    await prisma.user.upsert({
      where: { email: 'admin@example.com' },
      update: {},
      create: {
        email: 'admin@example.com',
        emailVerified: true,
        displayName: 'Demo Support',
        role: 'ADMIN',
      },
    });

    // `accountId` của cách đăng nhập bằng mật khẩu là `id` người dùng, nên tạo sau khi đã có họ.
    const demoUsers = await prisma.user.findMany({
      where: {
        email: {
          in: [
            'admin@example.com',
            'manager@example.com',
            'buyer@example.com',
            ...DEMO_AGENTS.map(({ email }) => email),
          ],
        },
      },
      select: { id: true },
    });
    for (const { id } of demoUsers) {
      await prisma.user.update({ where: { id }, data: { emailVerified: true } });
      const account = await prisma.account.upsert({
        where: { providerId_accountId: { providerId: 'credential', accountId: id } },
        update: {},
        create: { userId: id, providerId: 'credential', accountId: id, password },
      });
      // Bản demo từng dùng mật khẩu ai cũng biết: đổi mật khẩu và đóng mọi cách vào đã mở bằng nó.
      if (!process.env.SEED_PASSWORD || (await verify(account.password ?? '', plainPassword)))
        continue;
      await prisma.$transaction([
        prisma.account.update({ where: { id: account.id }, data: { password } }),
        prisma.passkey.deleteMany({ where: { userId: id } }),
        prisma.session.deleteMany({ where: { userId: id } }),
      ]);
    }

    /** Mỗi agent mẫu bán ở một vùng, khớp với lời giới thiệu. */
    const agentIdFor = (state: string) =>
      (state === 'TX' ? agentIds[1] : state === 'WA' ? agentIds[2] : undefined) ?? agent.id;

    for (const [index, demo] of DEMOS.entries()) {
      const externalId = `demo-${index + 1}`;
      const listedAt = new Date(Date.now() - index * 86_400_000);
      // Vài căn đã giảm giá hôm qua, để có nhãn và lịch sử giá.
      const cutUsd = index > 1 && index % 4 === 1 ? 25_000 : 0;
      const listing = await prisma.listing.upsert({
        where: { source_externalId: { source: 'demo', externalId } },
        update: { agentId: agentIdFor(demo.state) },
        create: {
          ...demo,
          source: 'demo',
          externalId,
          agentId: agentIdFor(demo.state),
          brokerageId: brokerage.id,
          listingBrokerageName: brokerage.name,
          description: `Demo listing in ${demo.city}, ${demo.state}. Bright rooms, updated kitchen and close to transit.`,
          propertyTaxYearlyUsd: Math.round(demo.priceUsd * 0.011),
          yearBuilt: 1962 + index * 5,
          ...(demo.type === 'single_family'
            ? { lotSqft: demo.sqft * 3 }
            : { hoaMonthlyUsd: 250 + index * 20 }),
          listedAt,
          priceEvents: {
            create: [
              { priceUsd: demo.priceUsd + cutUsd, status: 'active', createdAt: listedAt },
              ...(cutUsd
                ? [
                    {
                      priceUsd: demo.priceUsd,
                      previousPriceUsd: demo.priceUsd + cutUsd,
                      status: 'active' as const,
                      createdAt: new Date(Date.now() - 86_400_000),
                    },
                  ]
                : []),
            ],
          },
        },
      });
      const existing = await prisma.listingPhoto.count({ where: { listingId: listing.id } });
      if (existing === 0) {
        await prisma.listingPhoto.createMany({
          data: [0, 1, 2].map((offset) => ({
            listingId: listing.id,
            url: photoUrl(PHOTOS[(index + offset) % PHOTOS.length] ?? PHOTOS[0]!),
            alt: `${demo.addressLine}, photo ${offset + 1}`,
            width: 1200,
            height: 800,
            position: offset,
          })),
        });
      }
      // Vài căn mở cửa chiều chủ nhật này, từ 1 tới 4 giờ. Chạy lại thì thêm buổi mới nếu buổi cũ đã qua.
      const timeZone = suggestTimeZone(demo.state);
      const { to } = weekendIn(timeZone);
      const endsAt = new Date(+to - 8 * 3_600_000);
      if (index % 5 === 1 && endsAt > new Date()) {
        const planned = await prisma.openHouse.count({
          where: { listingId: listing.id, endsAt: { gt: new Date() } },
        });
        if (planned === 0) {
          await prisma.openHouse.create({
            data: {
              listingId: listing.id,
              startsAt: new Date(+endsAt - 3 * 3_600_000),
              endsAt,
              timeZone,
            },
          });
        }
      }
      // Căn nhà ở đầu trang chủ: cặp ảnh ngày và đêm đã căn cùng góc, web tự phục vụ. Vị trí âm để
      // đứng trước ảnh đã có mà không phải sửa chúng.
      const lit = await prisma.listingPhoto.count({
        where: { listingId: listing.id, light: { not: null } },
      });
      if (index === 0 && lit === 0) {
        await prisma.listingPhoto.createMany({
          data: (['night', 'day'] as const).map((light, offset) => ({
            listingId: listing.id,
            url: `/images/demo/house-${light}.jpg`,
            alt: `${demo.addressLine} at ${light === 'night' ? 'night' : 'noon'}`,
            width: 1800,
            height: 1200,
            position: offset - 2,
            light,
          })),
        });
      }
    }
    console.log(`Seeded ${DEMOS.length} demo listings.`);
    if (process.argv.includes('--more')) {
      await seedMoreAreas(prisma, { agentIds, brokerage }, photoUrl);
    }
    await fillDemoDetails(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
