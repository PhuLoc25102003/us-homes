import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AccessTokenService } from '../../src/common/auth/access-token.service';
import type { Prisma } from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service';

let sequence = 0;
const next = () => (sequence += 1);

/** Tạo người dùng và header đăng nhập: `request(...).set(user.auth)`. */
export async function createUser(
  app: NestFastifyApplication,
  data: Partial<Prisma.UserUncheckedCreateInput> = {},
) {
  const user = await app.get(PrismaService).user.create({
    data: { email: `user-${next()}@example.com`, displayName: 'Test user', ...data },
  });
  const token = await app.get(AccessTokenService).sign(user);
  return { ...user, auth: { authorization: `Bearer ${token}` } };
}

export function createBrokerage(app: NestFastifyApplication) {
  return app.get(PrismaService).brokerage.create({ data: { name: `Brokerage ${next()}` } });
}

export function createListing(
  app: NestFastifyApplication,
  data: Partial<Prisma.ListingUncheckedCreateInput> = {},
) {
  return app.get(PrismaService).listing.create({
    data: {
      type: 'condo',
      priceUsd: 500_000,
      beds: 2,
      baths: 1,
      addressLine: `${next()} Main St`,
      city: 'San Jose',
      state: 'CA',
      postalCode: '95112',
      latitude: 37.3,
      longitude: -121.9,
      ...data,
    },
  });
}

/** IP riêng cho mỗi lần gọi, để rate limit theo IP của ca này không ảnh hưởng ca khác. */
export const freshIp = () => ({ 'x-forwarded-for': `10.0.${next() % 250}.${next() % 250}` });
