import { Injectable } from '@nestjs/common';
import type { UpdateAgentProfileInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

interface PageQuery {
  brokerageId: string;
  after: { name: string; id: string } | null;
  take: number;
}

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

  /** Người đã đăng hồ sơ, còn hoạt động và còn vai trò agent, xếp theo tên. */
  listPublished({ brokerageId, after, take }: PageQuery) {
    return this.prisma.user.findMany({
      where: {
        brokerageId,
        role: { in: ['AGENT', 'BROKER_ADMIN'] },
        deletedAt: null,
        agentProfile: { isPublished: true },
        ...(after && {
          OR: [
            { displayName: { gt: after.name } },
            { displayName: after.name, id: { gt: after.id } },
          ],
        }),
      },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      take,
      select: {
        id: true,
        displayName: true,
        licenseNumber: true,
        agentProfile: { select: { photoUrl: true, bio: true } },
      },
    });
  }
}
