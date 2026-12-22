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
    passwordHash: `${name}-password-hash`,
    agentProfile: { create: { bio: `${name} bio` } },
    oauthAccounts: { create: { provider: 'google', subject: `${name}-subject` } },
    refreshSessions: {
      create: {
        tokenHash: `${name}-token-hash`,
        familyId: `${name}-family`,
        ip: '10.0.0.1',
        userAgent: `${name} browser`,
        expiresAt: new Date('2030-01-01'),
      },
    },
    savedHomes: { create: { listingId: listing.id } },
    savedSearches: { create: { filters: { city: `${name} City` }, filterKey: name } },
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
      sessions: [{ ip: '10.0.0.1', userAgent: 'Ann browser', revokedAt: null }],
      savedHomes: [{ listingId: user.listing.id, addressLine: 'Ann St' }],
      savedSearches: [{ filters: { city: 'Ann City' } }],
    });
    expect(await prisma.auditLog.findMany({ where: { action: 'user.export' } })).toMatchObject([
      { actorId: user.id, entityId: user.id },
    ]);
  });

  it('không trả hash, mã của Google hay lead trùng email', async () => {
    const user = await createFullUser('Ann');
    await prisma.lead.create({
      data: {
        listingId: user.listing.id,
        name: 'Someone else',
        email: user.email,
        message: 'secret message',
      },
    });
    const { text } = await http().get(URL).set(user.auth).expect(200);
    expect(text).not.toMatch(/hash|subject|family|secret message|Someone else/i);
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
      sessions: [],
      savedHomes: [],
      savedSearches: [],
    });
  });
});
