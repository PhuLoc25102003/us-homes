import { Injectable } from '@nestjs/common';
import type { AcceptStaffInviteInput, StaffRole } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const INVITE_SELECT = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
} satisfies Prisma.StaffInviteSelect;
export type InviteRow = Prisma.StaffInviteGetPayload<{ select: typeof INVITE_SELECT }>;

const ACCOUNT_SELECT = {
  id: true,
  role: true,
  brokerageId: true,
  emailVerified: true,
  deletedAt: true,
  lockedAt: true,
} satisfies Prisma.UserSelect;

/** Mật khẩu đã băm. */
export type NewAccount = NonNullable<AcceptStaffInviteInput['account']>;

export type AcceptResult =
  | { status: 'accepted'; userId: string; brokerageId: string; role: StaffRole }
  | { status: 'invalid' }
  | { status: 'unavailable' }
  | { status: 'needs-account' };

/** Đã làm ở một công ty, bị khoá hoặc đã xoá thì không nhận lời được. */
export const canJoin = (user: Prisma.UserGetPayload<{ select: typeof ACCOUNT_SELECT }>) =>
  user.role === 'BUYER' && !user.deletedAt && !user.lockedAt;

@Injectable()
export class StaffInvitesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  list(brokerageId: string): Promise<InviteRow[]> {
    return this.prisma.staffInvite.findMany({
      where: { brokerageId },
      orderBy: { createdAt: 'desc' },
      select: INVITE_SELECT,
    });
  }

  findAccount(email: string) {
    return this.prisma.user.findUnique({ where: { email }, select: ACCOUNT_SELECT });
  }

  /** Mời lại cùng email thì thay lời mời cũ, link cũ hết dùng được. */
  async save({
    brokerageId,
    email,
    ...data
  }: {
    brokerageId: string;
    email: string;
    role: StaffRole;
    tokenHash: string;
    expiresAt: Date;
  }) {
    const { brokerage, ...invite } = await this.prisma.staffInvite.upsert({
      where: { brokerageId_email: { brokerageId, email } },
      create: { brokerageId, email, ...data },
      update: data,
      select: { ...INVITE_SELECT, brokerage: { select: { name: true } } },
    });
    return { invite, brokerageName: brokerage.name };
  }

  async remove(id: string): Promise<void> {
    await this.prisma.staffInvite.deleteMany({ where: { id } });
  }

  findOpen(tokenHash: string, now: Date) {
    return this.prisma.staffInvite.findFirst({
      where: { tokenHash, expiresAt: { gt: now } },
      select: { ...INVITE_SELECT, brokerage: { select: { name: true } } },
    });
  }

  /**
   * Nhận lời và xoá lời mời trong một transaction, nên link chỉ dùng được một lần.
   * Tài khoản chưa xác minh email có thể do người khác tạo trước bằng email này: đặt lại tên, mật
   * khẩu và bỏ mọi cách đăng nhập cũ.
   */
  accept(tokenHash: string, now: Date, account?: NewAccount): Promise<AcceptResult> {
    return this.prisma.$transaction(async (tx) => {
      const invite = await tx.staffInvite.findFirst({
        where: { tokenHash, expiresAt: { gt: now } },
        select: { id: true, email: true, role: true, brokerageId: true },
      });
      if (!invite) return { status: 'invalid' };
      const { email, brokerageId } = invite;
      const role = invite.role as StaffRole;
      const user = await tx.user.findUnique({ where: { email }, select: ACCOUNT_SELECT });
      if (user && !canJoin(user)) return { status: 'unavailable' };
      const isReady = user?.emailVerified ?? false;
      if (!isReady && !account) return { status: 'needs-account' };

      const { count } = await tx.staffInvite.deleteMany({ where: { id: invite.id } });
      if (count === 0) return { status: 'invalid' };

      const job = { role, brokerageId };
      if (user && isReady) {
        await tx.user.update({ where: { id: user.id }, data: job, select: { id: true } });
        return { status: 'accepted', userId: user.id, ...job };
      }
      if (!account) return { status: 'needs-account' };
      if (user) {
        const mine = { where: { userId: user.id } };
        await tx.session.deleteMany(mine);
        await tx.account.deleteMany(mine);
        await tx.passkey.deleteMany(mine);
        await tx.twoFactor.deleteMany(mine);
      }
      const data = {
        ...job,
        displayName: account.displayName,
        emailVerified: true,
        mfaEnabled: false,
      };
      const { id: userId } = await tx.user.upsert({
        where: { email },
        create: { email, ...data },
        update: data,
        select: { id: true },
      });
      await tx.account.create({
        data: { userId, providerId: 'credential', accountId: userId, password: account.password },
        select: { id: true },
      });
      return { status: 'accepted', userId, ...job };
    });
  }
}
