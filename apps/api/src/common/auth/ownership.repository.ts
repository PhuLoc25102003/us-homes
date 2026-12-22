import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { BaseRepository } from '../base/base.repository';

export type OwnedResource = 'listing' | 'lead';

@Injectable()
export class OwnershipRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Trả id chủ sở hữu, hoặc `null` nếu tài nguyên không tồn tại hay đã xoá mềm. */
  async findOwnerId(resource: OwnedResource, id: string): Promise<string | null> {
    if (resource === 'listing') {
      const listing = await this.prisma.listing.findFirst({
        where: { id, deletedAt: null },
        select: { agentId: true },
      });
      return listing?.agentId ?? null;
    }

    const lead = await this.prisma.lead.findUnique({
      where: { id },
      select: { assignedAgentId: true },
    });
    return lead?.assignedAgentId ?? null;
  }
}
