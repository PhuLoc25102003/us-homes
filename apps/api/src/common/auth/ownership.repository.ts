import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { BaseRepository } from '../base/base.repository';
import type { ResourceOwner } from './can-manage-listing';

export type OwnedResource = 'listing' | 'removedListing' | 'lead' | 'staff' | 'staffInvite';

@Injectable()
export class OwnershipRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Agent và công ty của tài nguyên, hoặc `null` nếu không tồn tại hay đã xoá mềm (`removedListing` thì ngược lại). */
  async findOwner(
    resource: OwnedResource,
    id: string,
  ): Promise<(ResourceOwner & { source?: string }) | null> {
    if (resource === 'listing' || resource === 'removedListing') {
      return this.prisma.listing.findFirst({
        where: { id, deletedAt: resource === 'listing' ? null : { not: null } },
        select: { agentId: true, brokerageId: true, source: true },
      });
    }

    if (resource === 'staff') {
      const user = await this.prisma.user.findFirst({
        where: { id, deletedAt: null, role: { not: 'BUYER' } },
        select: { role: true, brokerageId: true },
      });
      // ADMIN không thuộc công ty nào, để quản lý công ty không đụng tới được.
      return user && { agentId: id, brokerageId: user.role === 'ADMIN' ? null : user.brokerageId };
    }

    if (resource === 'staffInvite') {
      const invite = await this.prisma.staffInvite.findUnique({
        where: { id },
        select: { brokerageId: true },
      });
      return invite && { agentId: null, brokerageId: invite.brokerageId };
    }

    const lead = await this.prisma.lead.findUnique({
      where: { id },
      select: { assignedAgentId: true, brokerageId: true },
    });
    return lead && { agentId: lead.assignedAgentId, brokerageId: lead.brokerageId };
  }
}
