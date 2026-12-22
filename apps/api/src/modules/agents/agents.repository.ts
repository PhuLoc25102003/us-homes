import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

interface PageQuery {
  brokerageId: string;
  after: { name: string; id: string } | null;
  take: number;
}

@Injectable()
export class AgentsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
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
