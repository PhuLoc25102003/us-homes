import { Injectable } from '@nestjs/common';
import type { StaffRole, UpdateAgentProfileInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

interface PageQuery {
  brokerageId: string;
  after: { name: string; id: string } | null;
  take: number;
}

/** Phần sau cursor của danh sách xếp theo tên, rồi `id`. */
const afterName = (after: PageQuery['after']) =>
  after && {
    OR: [{ displayName: { gt: after.name } }, { displayName: after.name, id: { gt: after.id } }],
  };

const published = (brokerageId: string) =>
  ({
    brokerageId,
    role: { in: ['AGENT', 'BROKER_ADMIN'] },
    deletedAt: null,
    agentProfile: { isPublished: true },
  }) satisfies Prisma.UserWhereInput;

const AGENT_SELECT = {
  id: true,
  displayName: true,
  licenseNumber: true,
  agentProfile: { select: { photoUrl: true, bio: true } },
} satisfies Prisma.UserSelect;
export type AgentRow = Prisma.UserGetPayload<{ select: typeof AGENT_SELECT }>;

const PROFILE_SELECT = {
  displayName: true,
  licenseNumber: true,
  agentProfile: { select: { photoUrl: true, bio: true, isPublished: true } },
} as const;

@Injectable()
export class AgentsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  findProfile(userId: string) {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: PROFILE_SELECT,
    });
  }

  saveProfile(userId: string, { name, licenseNumber, bio, isPublished }: UpdateAgentProfileInput) {
    const profile = { bio, isPublished };
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        displayName: name,
        licenseNumber: licenseNumber || null,
        agentProfile: { upsert: { create: profile, update: profile } },
      },
      select: PROFILE_SELECT,
    });
  }

  /** `null` là gỡ ảnh. */
  savePhoto(userId: string, photo: { url: string; key: string } | null) {
    const data = { photoUrl: photo?.url ?? null, photoKey: photo?.key ?? null };
    return this.prisma.user.update({
      where: { id: userId },
      data: { agentProfile: { upsert: { create: data, update: data } } },
      select: PROFILE_SELECT,
    });
  }

  /** Nhân viên một công ty, hoặc mọi nhân viên kể cả ADMIN khi `brokerageId` là `null`. */
  listStaff({
    brokerageId,
    after,
    take,
  }: Omit<PageQuery, 'brokerageId'> & { brokerageId: string | null }) {
    return this.prisma.user.findMany({
      where: {
        ...(brokerageId === null
          ? { role: { not: 'BUYER' } }
          : { brokerageId, role: { in: ['AGENT', 'BROKER_ADMIN'] } }),
        deletedAt: null,
        ...afterName(after),
      },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true, displayName: true, email: true, role: true, mfaEnabled: true },
    });
  }

  /** Gỡ xác thực hai lớp, passkey (có thể nằm trong máy bị mất) và mọi phiên. Trả email, hoặc `null` nếu người này chưa bật. */
  removeMfa(userId: string): Promise<string | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: userId, mfaEnabled: true },
        data: { mfaEnabled: false },
      });
      if (count === 0) return null;
      await tx.twoFactor.deleteMany({ where: { userId } });
      await tx.passkey.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      const { email } = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true },
      });
      return email;
    });
  }

  async changeRole(id: string, role: StaffRole): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { role }, select: { id: true } });
  }

  /**
   * Người bị gỡ thành người mua và bị đăng xuất; nhà và khách của công ty sang tên người nhận.
   * Trả `null`, không đổi gì, nếu người nhận không phải nhân viên khác của công ty này.
   */
  removeFromStaff(
    id: string,
    brokerageId: string,
    transferToId: string,
  ): Promise<{ listings: number; leads: number } | null> {
    return this.prisma.$transaction(async (tx) => {
      const heirs = await tx.user.count({
        where: {
          id: { equals: transferToId, not: id },
          brokerageId,
          role: { in: ['AGENT', 'BROKER_ADMIN'] },
          deletedAt: null,
        },
      });
      if (heirs === 0) return null;
      const listings = await tx.listing.updateMany({
        where: { agentId: id, brokerageId },
        data: { agentId: transferToId },
      });
      const leads = await tx.lead.updateMany({
        where: { assignedAgentId: id, brokerageId },
        data: { assignedAgentId: transferToId },
      });
      await tx.agentProfile.updateMany({ where: { userId: id }, data: { isPublished: false } });
      await tx.session.deleteMany({ where: { userId: id } });
      await tx.user.update({
        where: { id },
        data: { role: 'BUYER', brokerageId: null },
        select: { id: true },
      });
      return { listings: listings.count, leads: leads.count };
    });
  }

  /** Người đã đăng hồ sơ, còn hoạt động và còn vai trò agent. */
  findPublished(id: string, brokerageId: string) {
    return this.prisma.user.findFirst({
      where: { id, ...published(brokerageId) },
      select: AGENT_SELECT,
    });
  }

  /** Như `findPublished` cho cả công ty, xếp theo tên. */
  listPublished({ brokerageId, after, take }: PageQuery) {
    return this.prisma.user.findMany({
      where: { ...published(brokerageId), ...afterName(after) },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      take,
      select: AGENT_SELECT,
    });
  }
}
