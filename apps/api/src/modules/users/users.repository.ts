import { Injectable } from '@nestjs/common';
import type { AuthUser, OAuthProvider, RegisterInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const UNIQUE_VIOLATION = 'P2002';

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION;

const ACCOUNT_SELECT = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  tokenVersion: true,
  lockedAt: true,
} as const;

type NewUser = Pick<RegisterInput, 'email' | 'displayName'> & { passwordHash: string };
export type Account = AuthUser & { tokenVersion: number; lockedAt: Date | null };
export type UserCredentials = Account & { passwordHash: string | null };

export function toAuthUser({ id, email, displayName, role }: AuthUser): AuthUser {
  return { id, email, displayName, role };
}

@Injectable()
export class UsersRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Trả `false` nếu email đã tồn tại. Người đăng ký luôn là BUYER, vai trò khác do ADMIN cấp. */
  async createIfEmailFree(data: NewUser): Promise<boolean> {
    try {
      await this.prisma.user.create({ data: { ...data, role: 'BUYER' }, select: { id: true } });
      return true;
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }
  }

  findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    return this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { ...ACCOUNT_SELECT, passwordHash: true },
    });
  }

  findAccount(id: string): Promise<Account | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: ACCOUNT_SELECT,
    });
  }

  /** Mọi dữ liệu cá nhân của một người, trừ hash mật khẩu, hash token và mã của Google, Apple. */
  findPersonalData(id: string) {
    const newestFirst = { orderBy: { createdAt: 'desc' } } as const;
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        licenseNumber: true,
        createdAt: true,
        agentProfile: { select: { photoUrl: true, bio: true, isPublished: true } },
        oauthAccounts: { ...newestFirst, select: { provider: true, createdAt: true } },
        refreshSessions: {
          orderBy: { expiresAt: 'desc' },
          select: { ip: true, userAgent: true, expiresAt: true, revokedAt: true },
        },
        savedHomes: {
          ...newestFirst,
          select: {
            listingId: true,
            createdAt: true,
            listing: { select: { addressLine: true, city: true, state: true, postalCode: true } },
          },
        },
        savedSearches: {
          ...newestFirst,
          select: { filters: true, createdAt: true, lastViewedAt: true },
        },
      },
    });
  }

  /** Tìm theo mã của nhà cung cấp, không theo email: email của họ có thể đổi. */
  async findByOAuth(provider: OAuthProvider, subject: string): Promise<Account | null> {
    const link = await this.prisma.oAuthAccount.findFirst({
      where: { provider, subject, user: { deletedAt: null } },
      select: { user: { select: ACCOUNT_SELECT } },
    });
    return link?.user ?? null;
  }

  /** Nối thêm nơi đăng nhập cho tài khoản chỉ dùng Google hoặc Apple, tức email đã xác minh. */
  async linkOAuthIfPasswordless(
    email: string,
    provider: OAuthProvider,
    subject: string,
  ): Promise<Account | null> {
    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null, passwordHash: null, oauthAccounts: { some: {} } },
      select: ACCOUNT_SELECT,
    });
    if (!user) return null;
    await this.prisma.oAuthAccount.create({
      data: { userId: user.id, provider, subject },
      select: { id: true },
    });
    return user;
  }

  /** Trả `null` nếu email đã có tài khoản. */
  async createWithOAuth(
    data: Pick<AuthUser, 'email' | 'displayName'>,
    provider: OAuthProvider,
    subject: string,
  ): Promise<Account | null> {
    try {
      return await this.prisma.user.create({
        data: { ...data, role: 'BUYER', oauthAccounts: { create: { provider, subject } } },
        select: ACCOUNT_SELECT,
      });
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  }
}
