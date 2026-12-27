import { Injectable } from '@nestjs/common';
import {
  OWN_LISTING_SOURCES,
  oauthProviderSchema,
  type AuthUser,
  type CursorPagination,
  type OAuthProvider,
  type UpdateUserAccessInput,
  type UserSearch,
} from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { contains } from '../../common/base/text-search';
import { olderThan } from '../../common/base/pagination';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { sentByUser, THREAD_SELECT, TOUR_SELECT } from '../leads/leads.repository';
import { mergeThread } from '../leads/place-lead.repository';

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

const STAFF_ROLES = ['AGENT', 'BROKER_ADMIN'] as const;

/** Cùng điều kiện với trang quản lý nhà, để bấm vào con số thì thấy đúng chừng ấy nhà. */
const HOME_FOR_SALE = {
  status: 'active',
  deletedAt: null,
  source: { in: OWN_LISTING_SOURCES },
} satisfies Prisma.ListingWhereInput;

const SUMMARY_SELECT = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  lockedAt: true,
  brokerage: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

/** Người nhận được nhà và khách khi `id` rời công ty. */
const heirsOf = (id: string, brokerageId: string) =>
  ({
    id: { not: id },
    brokerageId,
    role: { in: [...STAFF_ROLES] },
    deletedAt: null,
    lockedAt: null,
  }) satisfies Prisma.UserWhereInput;

/**
 * Nhà và khách của công ty sang tên `transferToId` (hoặc để trống), hồ sơ công khai ẩn đi và mọi
 * phiên bị đóng. Không đổi vai trò. Trả `null`, không đổi gì, nếu người nhận không hợp lệ.
 */
export async function leaveBrokerage(
  tx: Prisma.TransactionClient,
  id: string,
  brokerageId: string,
  transferToId: string | null,
): Promise<{ listings: number; leads: number } | null> {
  if (transferToId) {
    const heir = await tx.user.count({
      where: { AND: [{ id: transferToId }, heirsOf(id, brokerageId)] },
    });
    if (heir === 0) return null;
  }
  const listings = await tx.listing.updateMany({
    where: { agentId: id, brokerageId },
    data: { agentId: transferToId },
  });
  const threads = await tx.clientThread.findMany({
    where: { leads: { some: { assignedAgentId: id, brokerageId } } },
    select: { id: true },
  });
  const leads = await tx.lead.updateMany({
    where: { assignedAgentId: id, brokerageId },
    data: { assignedAgentId: transferToId },
  });
  // Khách từng nói chuyện với cả hai người thì từ nay chỉ còn một cuộc.
  for (const thread of threads) await mergeThread(tx, thread.id);
  await tx.sellerRequest.updateMany({
    where: { assignedAgentId: id, brokerageId },
    data: { assignedAgentId: transferToId },
  });
  // Không còn là đồng nghiệp thì không trực thay cho nhau nữa.
  await tx.user.updateMany({
    where: { OR: [{ id }, { awayCoverId: id }] },
    data: { awayCoverId: null },
  });
  await tx.agentProfile.updateMany({ where: { userId: id }, data: { isPublished: false } });
  await tx.session.deleteMany({ where: { userId: id } });
  return { listings: listings.count, leads: leads.count };
}

/** Đóng mọi phiên và bỏ mọi cách đăng nhập, khi tài khoản có thể do người khác tạo trước. */
export async function dropLogins(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  const mine = { where: { userId } };
  await tx.session.deleteMany(mine);
  await tx.account.deleteMany(mine);
  await tx.passkey.deleteMany(mine);
  await tx.twoFactor.deleteMany(mine);
}

interface Access {
  role: UserSearch['role'];
  brokerageName: string | null;
}
export type UpdateAccessResult =
  | {
      status: 'updated';
      /** Công ty có người rời đi, hoặc công ty vừa nhận người. */
      brokerageId: string | null;
      before: Access;
      after: Access;
      moved: { listings: number; leads: number };
    }
  | { status: 'not-found' }
  | { status: 'is-admin' }
  | { status: 'unverified' }
  | { status: 'no-brokerage' }
  | { status: 'no-heir' };

type UserFilter = Pick<UserSearch, 'text' | 'role' | 'brokerageId' | 'isLocked' | 'needsMfa'>;

function searchWhere({
  text,
  role,
  brokerageId,
  isLocked,
  needsMfa,
}: UserFilter): Prisma.UserWhereInput {
  return {
    deletedAt: null,
    role,
    brokerageId,
    ...(isLocked !== undefined && { lockedAt: isLocked ? { not: null } : null }),
    ...(text && { OR: [{ email: contains(text) }, { displayName: contains(text) }] }),
    // `AND` để không đè `role` và `isLocked` người dùng đã chọn.
    ...(needsMfa && { AND: { role: { not: 'BUYER' }, mfaEnabled: false, lockedAt: null } }),
  };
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

  async rename(id: string, displayName: string): Promise<{ account: Account; before: string }> {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({
        where: { id },
        select: { displayName: true },
      });
      const account = await tx.user.update({
        where: { id },
        data: { displayName },
        select: ACCOUNT_SELECT,
      });
      return { account, before: before.displayName };
    });
  }

  findPhoto(id: string) {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { image: true, sharesPhoto: true },
    });
  }

  async savePhoto(id: string, image: string | null): Promise<void> {
    await this.prisma.user.updateMany({ where: { id }, data: { image } });
  }

  sharePhoto(id: string, sharesPhoto: boolean) {
    return this.prisma.user.update({
      where: { id },
      data: { sharesPhoto },
      select: { image: true, sharesPhoto: true },
    });
  }

  listSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, userAgent: true, updatedAt: true },
    });
  }

  /** Đóng `sessionId`, hoặc mọi phiên khi không có. Không bao giờ đóng phiên đang dùng. */
  async endOtherSessions(userId: string, currentId: string, sessionId?: string): Promise<number> {
    const { count } = await this.prisma.session.deleteMany({
      where: { userId, AND: [{ id: sessionId }, { id: { not: currentId } }] },
    });
    return count;
  }

  count(filter: UserFilter): Promise<number> {
    return this.prisma.user.count({ where: searchWhere(filter) });
  }

  countHomesForSale(): Promise<number> {
    return this.prisma.listing.count({ where: HOME_FOR_SALE });
  }

  /** Cùng cách đếm với `needsMfa`, để hai số so được với nhau. */
  countStaff(): Promise<number> {
    return this.prisma.user.count({
      where: { deletedAt: null, lockedAt: null, role: { not: 'BUYER' } },
    });
  }

  /** Tài khoản mở theo tuần, `week` là thứ Hai dạng `2026-12-21`. Không đếm tài khoản đã xoá. */
  createdByWeek(from: Date) {
    return this.prisma.$queryRaw<{ week: string; isStaff: boolean; count: number }[]>`
      SELECT to_char(date_trunc('week', "createdAt"), 'YYYY-MM-DD') AS week,
        role <> 'BUYER' AS "isStaff", count(*)::int AS count
      FROM "User" WHERE "deletedAt" IS NULL AND "createdAt" >= ${from}
      GROUP BY 1, 2
    `;
  }

  /** Mọi tài khoản còn dùng, xếp theo tên. */
  search(filter: UserFilter, skip: number, take: number) {
    return this.prisma.user.findMany({
      where: searchWhere(filter),
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      skip,
      take,
      select: SUMMARY_SELECT,
    });
  }

  async findDetail(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        ...SUMMARY_SELECT,
        emailVerified: true,
        mfaEnabled: true,
        createdAt: true,
        accounts: { select: { providerId: true } },
        _count: { select: { listings: { where: { deletedAt: null } }, assignedLeads: true } },
      },
    });
    if (!user) return null;
    const coworkers = user.brokerage
      ? await this.prisma.user.findMany({
          where: heirsOf(id, user.brokerage.id),
          orderBy: { displayName: 'asc' },
          select: { id: true, displayName: true },
        })
      : [];
    return { ...user, coworkers };
  }

  /** Đổi vai trò và công ty. Rời công ty cũ thì bàn giao nhà và khách trong cùng transaction. */
  updateAccess(
    id: string,
    { role, brokerageId, transferToId }: UpdateUserAccessInput,
  ): Promise<UpdateAccessResult> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findFirst({
        where: { id, deletedAt: null },
        select: { ...SUMMARY_SELECT, emailVerified: true },
      });
      if (!user) return { status: 'not-found' };
      if (user.role === 'ADMIN') return { status: 'is-admin' };
      // Chưa xác minh thì có thể không phải chủ email: không trao quyền nhân viên.
      if (role !== 'BUYER' && !user.emailVerified) return { status: 'unverified' };
      const next = brokerageId
        ? await tx.brokerage.findUnique({ where: { id: brokerageId }, select: { name: true } })
        : null;
      if (brokerageId && !next) return { status: 'no-brokerage' };

      const old = user.brokerage;
      let moved = { listings: 0, leads: 0 };
      if (old && old.id !== brokerageId) {
        const result = await leaveBrokerage(tx, id, old.id, transferToId);
        if (!result) return { status: 'no-heir' };
        moved = result;
      }
      await tx.user.update({ where: { id }, data: { role, brokerageId }, select: { id: true } });
      return {
        status: 'updated',
        brokerageId: old?.id ?? brokerageId,
        before: { role: user.role, brokerageName: old?.name ?? null },
        after: { role, brokerageName: next?.name ?? null },
        moved,
      };
    });
  }

  /**
   * Khoá thì đóng mọi phiên. `hasChanged` là `false` khi đã ở trạng thái đó. Quản lý công ty
   * (`byManager`) chỉ mở được người do quản lý khoá, nếu không thì `isHeld` là `true`.
   */
  setLocked(
    id: string,
    isLocked: boolean,
    byManager = false,
  ): Promise<{
    isAdmin: boolean;
    isHeld: boolean;
    brokerageId: string | null;
    hasChanged: boolean;
  } | null> {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findFirst({
        where: { id, deletedAt: null },
        select: { role: true, brokerageId: true, lockedAt: true, lockedByManager: true },
      });
      if (!user) return null;
      const { brokerageId } = user;
      const unchanged = { isAdmin: false, isHeld: false, brokerageId, hasChanged: false };
      if (user.role === 'ADMIN') return { ...unchanged, isAdmin: true };
      if (byManager && !isLocked && user.lockedAt && !user.lockedByManager) {
        return { ...unchanged, isHeld: true };
      }
      const { count } = await tx.user.updateMany({
        where: {
          id,
          lockedAt: isLocked ? null : { not: null },
          // Hỗ trợ của trang có thể vừa khoá xen vào giữa.
          ...(byManager && !isLocked && { lockedByManager: true }),
        },
        data: { lockedAt: isLocked ? new Date() : null, lockedByManager: isLocked && byManager },
      });
      if (isLocked) await tx.session.deleteMany({ where: { userId: id } });
      return { ...unchanged, hasChanged: count > 0 };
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
        image: true,
        sharesPhoto: true,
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
            rating: true,
            checks: true,
            createdAt: true,
            listing: { select: { addressLine: true, city: true, state: true, postalCode: true } },
          },
        },
        priceAlert: { select: { locale: true } },
        searchGroup: { select: { joinedAt: true } },
        savedSearches: {
          ...newestFirst,
          select: { filters: true, createdAt: true, lastViewedAt: true, emailLocale: true },
        },
      },
    });
  }

  /** Email đã xác minh, để biết tin nào là của người này. */
  /** Một trang tin đã gửi, mới nhất trước. */
  async listSentMessages(id: string, { cursor, limit }: CursorPagination) {
    const mine = await sentByUser(this.prisma, id);
    return this.prisma.lead.findMany({
      where: { AND: [mine, olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        message: true,
        ...TOUR_SELECT,
        ...THREAD_SELECT,
        createdAt: true,
        brokerage: { select: { name: true } },
        assignee: {
          select: { displayName: true, agentProfile: { select: { isPublished: true } } },
        },
        homeSets: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: { createdAt: true, _count: { select: { homes: true } } },
        },
        listing: {
          select: {
            id: true,
            addressLine: true,
            city: true,
            state: true,
            postalCode: true,
            deletedAt: true,
          },
        },
      },
    });
  }

  /** Yêu cầu bán nhà của người này, kèm lời chính họ viết. */
  findSellerRequests(id: string) {
    return this.prisma.sellerRequest.findMany({
      where: { senderId: id },
      orderBy: { createdAt: 'desc' },
      select: {
        address: true,
        phone: true,
        createdAt: true,
        replies: {
          where: { fromClient: true },
          orderBy: { createdAt: 'asc' },
          select: { message: true, createdAt: true },
        },
      },
    });
  }

  /** Mọi tin người này đã gửi qua form. */
  async findSentMessages(id: string) {
    const mine = await sentByUser(this.prisma, id);
    return this.prisma.lead.findMany({
      where: mine,
      orderBy: { createdAt: 'desc' },
      select: {
        message: true,
        tourDate: true,
        tourPart: true,
        createdAt: true,
        listing: { select: { addressLine: true, city: true, state: true, postalCode: true } },
        homeSets: {
          select: {
            homes: {
              orderBy: { position: 'asc' },
              select: {
                opinion: true,
                listing: {
                  select: { addressLine: true, city: true, state: true, postalCode: true },
                },
              },
            },
          },
        },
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

  /**
   * Google, Apple vừa xác nhận đây là chủ hộp thư, còn người đăng ký trước thì chưa: giao tài khoản
   * cho chủ hộp thư, đặt lại tên và bỏ mọi cách vào cũ. Trả `null` nếu không có tài khoản như vậy.
   */
  claimUnverified(
    { email, displayName }: Pick<AuthUser, 'email' | 'displayName'>,
    provider: OAuthProvider,
    subject: string,
  ): Promise<Account | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { email, deletedAt: null, emailVerified: false, role: 'BUYER' },
        data: { displayName, emailVerified: true, mfaEnabled: false },
      });
      if (count === 0) return null;
      const user = await tx.user.findUniqueOrThrow({ where: { email }, select: ACCOUNT_SELECT });
      await dropLogins(tx, user.id);
      await tx.account.create({
        data: { userId: user.id, providerId: provider, accountId: subject },
        select: { id: true },
      });
      return user;
    });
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
