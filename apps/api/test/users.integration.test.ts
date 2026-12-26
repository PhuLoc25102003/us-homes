import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

const URL = '/api/v1/users/me/export';
const http = () => request(app.getHttpServer());

/** Người dùng có đủ mọi loại dữ liệu cá nhân. */
async function createFullUser(name: string) {
  const listing = await createListing(app, { addressLine: `${name} St` });
  const user = await createUser(app, {
    displayName: name,
    agentProfile: { create: { bio: `${name} bio` } },
    accounts: {
      create: [
        { providerId: 'google', accountId: `${name}-subject` },
        { providerId: 'credential', accountId: name, password: `${name}-password-hash` },
      ],
    },
    sessions: {
      create: {
        token: `${name}-token-value`,
        ipAddress: '10.0.0.1',
        userAgent: `${name} browser`,
        expiresAt: new Date('2030-01-01'),
      },
    },
    passkeys: {
      create: {
        name: `${name} phone`,
        publicKey: `${name}-public-key-hash`,
        credentialID: `${name}-credential-hash`,
        counter: 0,
        deviceType: 'multiDevice',
        backedUp: true,
      },
    },
    savedHomes: {
      create: {
        listingId: listing.id,
        note: `${name} note`,
        rating: 4,
        checks: { roof: 'problem' },
      },
    },
    savedSearches: { create: { filters: { city: `${name} City` }, filterKey: name } },
    priceAlert: { create: { locale: 'es' } },
  });
  return { ...user, listing };
}

describe('tải dữ liệu cá nhân', () => {
  it('khách nhận 401', () => http().get(URL).expect(401));

  it('trả đủ dữ liệu của mình, kể cả nhà đã gỡ, và ghi nhật ký', async () => {
    const user = await createFullUser('Ann');
    await prisma.listing.update({
      where: { id: user.listing.id },
      data: { deletedAt: new Date() },
    });
    const response = await http().get(URL).set(user.auth).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body.data).toMatchObject({
      account: { id: user.id, email: user.email, displayName: 'Ann', role: 'BUYER' },
      agentProfile: { bio: 'Ann bio' },
      linkedLogins: [{ provider: 'google' }],
      passkeys: [{ name: 'Ann phone' }],
      sessions: expect.arrayContaining([
        expect.objectContaining({ ip: '10.0.0.1', userAgent: 'Ann browser' }),
      ]),
      savedHomes: [
        {
          listingId: user.listing.id,
          addressLine: 'Ann St',
          note: 'Ann note',
          rating: 4,
          checks: { roof: 'problem' },
        },
      ],
      priceEmailLocale: 'es',
      savedSearches: [{ filters: { city: 'Ann City' }, emailLocale: null }],
    });
    expect(await prisma.auditLog.findMany({ where: { action: 'user.export' } })).toMatchObject([
      { actorId: user.id, entityId: user.id },
    ]);
  });

  it('không trả hash hay mã của Google', async () => {
    const user = await createFullUser('Ann');
    const { text } = await http().get(URL).set(user.auth).expect(200);
    expect(text).not.toMatch(/hash|subject|family|token-value/i);
  });

  it('có tin gửi bằng email đã xác minh, không kèm tên, số điện thoại, IP', async () => {
    const user = await createUser(app, { emailVerified: true });
    const { id: listingId } = await createListing(app, { addressLine: '1 Oak St' });
    const lead = {
      listingId,
      name: 'Someone else',
      phone: '+14085550100',
      consentIp: '203.0.113.9',
      message: 'Is it still for sale?',
    };
    await prisma.lead.create({
      data: {
        ...lead,
        email: user.email,
        homeSets: {
          create: {
            tokenHash: 'secret-hash',
            expiresAt: new Date(),
            homes: { create: { listingId, position: 0, opinion: 'liked' } },
          },
        },
      },
    });
    await prisma.lead.create({
      data: { ...lead, email: 'other@example.com', message: 'Not mine' },
    });
    const { body, text } = await http().get(URL).set(user.auth).expect(200);
    expect(body.data.sentMessages).toEqual([
      {
        addressLine: '1 Oak St',
        city: 'San Jose',
        state: 'CA',
        postalCode: '95112',
        message: 'Is it still for sale?',
        tourDate: null,
        tourPart: null,
        sentAt: expect.any(String),
        pickedHomes: [
          {
            addressLine: '1 Oak St',
            city: 'San Jose',
            state: 'CA',
            postalCode: '95112',
            opinion: 'liked',
          },
        ],
      },
    ]);
    expect(text).not.toMatch(/Someone else|4085550100|203\.0\.113\.9|Not mine|secret-hash/);
  });

  it('email chưa xác minh thì không trả tin nào', async () => {
    const user = await createFullUser('Ann');
    await prisma.lead.create({
      data: { listingId: user.listing.id, name: 'Ann', email: user.email, message: 'secret' },
    });
    const { body } = await http().get(URL).set(user.auth).expect(200);
    expect(body.data.sentMessages).toEqual([]);
  });

  it('B không đọc được dữ liệu của A', async () => {
    await createFullUser('Ann');
    const other = await createUser(app, { displayName: 'Bob' });
    const { body, text } = await http().get(URL).set(other.auth).expect(200);
    expect(text).not.toContain('Ann');
    expect(body.data).toMatchObject({
      account: { displayName: 'Bob' },
      agentProfile: null,
      linkedLogins: [],
      passkeys: [],
      sessions: [{ ip: '127.0.0.1' }],
      savedHomes: [],
      savedSearches: [],
    });
  });
});

describe('ảnh của mình', () => {
  const PHOTO_URL = '/api/v1/users/me/photo';

  it('khách nhận 401', () => http().get(PHOTO_URL).expect(401));

  it('tắt chia sẻ chỉ đổi tài khoản của mình', async () => {
    const [ann, bob] = [
      await createUser(app, { image: 'https://lh3.googleusercontent.com/a/ann' }),
      await createUser(app, { image: 'https://lh3.googleusercontent.com/a/bob' }),
    ];
    const { body } = await http()
      .put(PHOTO_URL)
      .set(ann.auth)
      .send({ isShared: false })
      .expect(200);
    expect(body.data).toEqual({ url: 'https://lh3.googleusercontent.com/a/ann', isShared: false });
    const other = await http().get(PHOTO_URL).set(bob.auth).expect(200);
    expect(other.body.data).toEqual({
      url: 'https://lh3.googleusercontent.com/a/bob',
      isShared: true,
    });
  });
});
