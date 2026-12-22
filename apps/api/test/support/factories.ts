import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { FastifyRequest } from 'fastify';
import type { Prisma } from '../../src/generated/prisma/client';
import { SessionService } from '../../src/common/auth/session.service';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service';

let sequence = 0;
const next = () => (sequence += 1);

/** Tạo người dùng và header đăng nhập: `request(...).set(user.auth)`. */
export async function createUser(
  app: NestFastifyApplication,
  { deletedAt, lockedAt, mfaEnabled, ...data }: Partial<Prisma.UserUncheckedCreateInput> = {},
) {
  const { user: users } = app.get(PrismaService);
  const created = await users.create({
    data: { email: `user-${next()}@example.com`, displayName: 'Test user', ...data },
  });
  const request = { headers: {}, ip: '127.0.0.1' } as FastifyRequest;
  const { cookies } = await app.get(SessionService).start(created.id, request);
  // Đăng nhập xong mới khoá, xoá hoặc bật xác thực hai lớp, vì các tài khoản đó không vào thẳng được.
  // Nhân viên mặc định đã bật, để test nghiệp vụ không phải lo bước này.
  const user = await users.update({
    where: { id: created.id },
    data: { deletedAt, lockedAt, mfaEnabled: mfaEnabled ?? created.role !== 'BUYER' },
  });
  const cookie = cookies.map((value) => value.split(';')[0]).join('; ');
  return { ...user, auth: { cookie, origin: 'http://localhost:3000' } };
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
