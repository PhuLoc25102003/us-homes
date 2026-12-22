import { Injectable } from '@nestjs/common';
import { oauthProviderSchema, type AuthUser, type OAuthProvider } from '@homes/shared';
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
  lockedAt: true,
} as const;

export type Account = AuthUser & { lockedAt: Date | null };

export function toAuthUser({ id, email, displayName, role }: AuthUser): AuthUser {
  return { id, email, displayName, role };
}

@Injectable()
export class UsersRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  findAccount(id: string): Promise<Account | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: ACCOUNT_SELECT,
    });
  }

  /** Tính cả tài khoản đã xoá: email của họ không đăng ký lại được. */
  async isEmailTaken(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email } })) > 0;
  }

  /** `hasPassword` là `false` với người chỉ dùng Google hoặc Apple. */
  async findMfa(id: string): Promise<{ isEnabled: boolean; hasPassword: boolean } | null> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        mfaEnabled: true,
        accounts: { where: { providerId: 'credential' }, select: { id: true } },
      },
    });
    return user && { isEnabled: user.mfaEnabled, hasPassword: user.accounts.length > 0 };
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
        accounts: {
          ...newestFirst,
          where: { providerId: { in: oauthProviderSchema.options } },
          select: { providerId: true, createdAt: true },
        },
        passkeys: { ...newestFirst, select: { name: true, createdAt: true } },
        sessions: {
          ...newestFirst,
          select: { ipAddress: true, userAgent: true, expiresAt: true },
        },
        savedHomes: {
          ...newestFirst,
          select: {
            listingId: true,
            note: true,
            createdAt: true,
            listing: { select: { addressLine: true, city: true, state: true, postalCode: true } },
          },
        },
        priceAlert: { select: { locale: true } },
        savedSearches: {
          ...newestFirst,
          select: { filters: true, createdAt: true, lastViewedAt: true, emailLocale: true },
        },
      },
    });
  }

  /** Tin gửi qua form bằng email này. Chỉ khi chủ tài khoản đã xác minh email, nếu không thì trống. */
  async findSentMessages(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null, emailVerified: true },
      select: { email: true },
    });
    if (!user) return [];
    return this.prisma.lead.findMany({
      where: { email: user.email },
      orderBy: { createdAt: 'desc' },
      select: {
        message: true,
        tourDate: true,
        tourPart: true,
        createdAt: true,
        listing: { select: { addressLine: true, city: true, state: true, postalCode: true } },
      },
    });
  }

  /** Tìm theo mã của nhà cung cấp, không theo email: email của họ có thể đổi. */
  async findByOAuth(provider: OAuthProvider, subject: string): Promise<Account | null> {
    const link = await this.prisma.account.findFirst({
      where: { providerId: provider, accountId: subject, user: { deletedAt: null } },
      select: { user: { select: ACCOUNT_SELECT } },
    });
    return link?.user ?? null;
  }

  /** Nối thêm nơi đăng nhập, chỉ khi chủ tài khoản đã xác minh cùng email này. */
  async linkOAuthIfVerified(
    email: string,
    provider: OAuthProvider,
    subject: string,
  ): Promise<Account | null> {
    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null, emailVerified: true },
      select: ACCOUNT_SELECT,
    });
    if (!user) return null;
    await this.prisma.account.create({
      data: { userId: user.id, providerId: provider, accountId: subject },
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
        data: {
          ...data,
          role: 'BUYER',
          emailVerified: true,
          accounts: { create: { providerId: provider, accountId: subject } },
        },
        select: ACCOUNT_SELECT,
      });
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  }
}
