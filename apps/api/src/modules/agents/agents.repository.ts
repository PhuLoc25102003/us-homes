import { Injectable } from '@nestjs/common';
import type { Role, StaffRole, UpdateAgentProfileInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { contains } from '../../common/base/text-search';
import type { Prisma } from '../../generated/prisma/client';
import { afterName, type NameCursor } from '../../common/base/name-cursor';
import { awayOn, usToday } from '../../common/base/weeks';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ACTIVE } from '../listings/listings.repository';
import { leaveBrokerage } from '../users/users.repository';

interface PageQuery {
  brokerageId: string;
  after: NameCursor | null;
  take: number;
}

const published = (brokerageId: string) =>
  ({
    brokerageId,
    role: { in: ['AGENT', 'BROKER_ADMIN'] },
    deletedAt: null,
    lockedAt: null,
    agentProfile: { isPublished: true },
  }) satisfies Prisma.UserWhereInput;

const AGENT_SELECT = {
  id: true,
  displayName: true,
  licenseNumber: true,
  agentProfile: { select: { photoUrl: true, bio: true } },
} satisfies Prisma.UserSelect;
export type AgentRow = Prisma.UserGetPayload<{ select: typeof AGENT_SELECT }>;

/** Số ảnh nhà cạnh tên agent trong danh sách. */
const HOME_PHOTOS = 3;
const SUMMARY_SELECT = {
  ...AGENT_SELECT,
  listings: {
    where: { ...ACTIVE, photos: { some: {} } },
    orderBy: [{ listedAt: 'desc' }, { id: 'desc' }],
    take: HOME_PHOTOS,
    select: { photos: { select: { url: true }, orderBy: { position: 'asc' }, take: 1 } },
  },
} satisfies Prisma.UserSelect;

const COVER = { select: { id: true, displayName: true } } as const;

const PROFILE_SELECT = {
  displayName: true,
  licenseNumber: true,
  awayFrom: true,
  awayUntil: true,
  awayCover: COVER,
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
    text,
    role,
    after,
    take,
  }: Omit<PageQuery, 'brokerageId'> & {
    brokerageId: string | null;
    text: string;
    role?: Role;
  }) {
    return this.prisma.user.findMany({
      where: {
        ...(brokerageId === null
          ? { role: { not: 'BUYER' } }
          : { brokerageId, role: { in: ['AGENT', 'BROKER_ADMIN'] } }),
        deletedAt: null,
        // `AND` để `role` người dùng chọn chỉ thu hẹp phạm vi ở trên, không thay nó.
        AND: [{ role }, text ? { displayName: contains(text) } : {}, afterName(after) ?? {}],
      },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      take,
      select: {
        id: true,
        displayName: true,
        email: true,
        role: true,
        mfaEnabled: true,
        lockedAt: true,
        awayFrom: true,
        awayUntil: true,
      },
    });
  }

  /** Gỡ xác thực hai lớp, passkey (có thể nằm trong máy bị mất) và mọi phiên. Trả email và công ty, hoặc `null` nếu người này chưa bật. */
  removeMfa(userId: string): Promise<{ email: string; brokerageId: string | null } | null> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: userId, mfaEnabled: true },
        data: { mfaEnabled: false },
      });
      if (count === 0) return null;
      await tx.twoFactor.deleteMany({ where: { userId } });
      await tx.passkey.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, brokerageId: true },
      });
    });
  }

  findStaff(id: string) {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        displayName: true,
        email: true,
        role: true,
        mfaEnabled: true,
        createdAt: true,
        licenseNumber: true,
        lockedAt: true,
        awayFrom: true,
        awayUntil: true,
        awayCover: COVER,
        lockedByManager: true,
        agentProfile: { select: { isPublished: true } },
        _count: { select: { listings: { where: { deletedAt: null } }, assignedLeads: true } },
      },
    });
  }

  /** Trả kỳ nghỉ trước khi đổi. */
  setAway(
    id: string,
    away: { awayFrom: Date | null; awayUntil: Date | null; awayCoverId: string | null },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({
        where: { id },
        select: { displayName: true, awayFrom: true, awayUntil: true, awayCover: COVER },
      });
      await tx.user.update({ where: { id }, data: away, select: { id: true } });
      return before;
    });
  }

  /** Đồng nghiệp cùng công ty đang nghỉ và chọn người này trực thay. */
  covering(userId: string, brokerageId: string) {
    return this.prisma.user.findMany({
      where: { awayCoverId: userId, brokerageId, deletedAt: null, ...awayOn(usToday()) },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      select: { id: true, displayName: true, awayUntil: true },
    });
  }

  /** Buổi xem nhà và việc gọi lại của người này trong khoảng ngày, tính cả hai đầu. */
  async workBetween(agentId: string, from: Date, until: Date) {
    const days = { gte: from, lte: until };
    const open = { assignedAgentId: agentId, status: { not: 'closed' } } as const;
    const [visits, buyers, sellers] = await Promise.all([
      this.prisma.lead.count({ where: { ...open, tourDate: days } }),
      this.prisma.lead.count({ where: { ...open, remindOn: days } }),
      this.prisma.sellerRequest.count({ where: { ...open, remindOn: days } }),
    ]);
    return { visits, callBacks: buyers + sellers };
  }

  countNewLeads(agentId: string): Promise<number> {
    return this.prisma.lead.count({ where: { assignedAgentId: agentId, status: 'new' } });
  }

  /** Trả vai trò trước khi đổi. */
  changeRole(id: string, role: StaffRole) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id }, select: { role: true } });
      await tx.user.update({ where: { id }, data: { role }, select: { id: true } });
      return before.role;
    });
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
      const moved = await leaveBrokerage(tx, id, brokerageId, transferToId);
      if (!moved) return null;
      await tx.user.update({
        where: { id },
        data: { role: 'BUYER', brokerageId: null },
        select: { id: true },
      });
      // Không còn quản lý nào mở khoá được cho họ nữa.
      await tx.user.updateMany({
        where: { id, lockedByManager: true },
        data: { lockedAt: null, lockedByManager: false },
      });
      return moved;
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
      select: SUMMARY_SELECT,
    });
  }

  /** Số nhà đang bán của một agent, và khoảng giá. */
  async homeTotals(agentId: string) {
    const { _count, _min, _max } = await this.prisma.listing.aggregate({
      where: { ...ACTIVE, agentId },
      _count: { id: true },
      _min: { priceUsd: true },
      _max: { priceUsd: true },
    });
    return { homeCount: _count.id, minPriceUsd: _min.priceUsd, maxPriceUsd: _max.priceUsd };
  }

  /** Số nhà đang bán của từng agent ở từng thành phố, nhiều nhà trước. */
  countHomesByCity(agentIds: string[]) {
    return this.prisma.listing.groupBy({
      by: ['agentId', 'state', 'city'],
      where: { ...ACTIVE, agentId: { in: agentIds } },
      _count: { id: true },
      orderBy: [{ _count: { id: 'desc' } }, { city: 'asc' }, { state: 'asc' }],
    });
  }
}
