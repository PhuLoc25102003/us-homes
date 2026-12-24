import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { REPLY_SELECT, type LeadScope } from './leads.repository';

export type ReplyRow = Prisma.LeadReplyGetPayload<{ select: typeof REPLY_SELECT }>;

@Injectable()
export class LeadRepliesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** `null` khi ngoài phạm vi được xem. */
  findRecipient(id: string, scope: LeadScope) {
    return this.prisma.lead.findFirst({
      where: { AND: [{ id }, scope] },
      select: {
        email: true,
        locale: true,
        listing: { select: { addressLine: true, city: true, state: true } },
      },
    });
  }

  findSender(id: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { displayName: true, email: true },
    });
  }

  /** Lưu lời đã gửi. Tin đang chờ thành đã liên hệ; tin đã đóng thì vẫn đóng. */
  async add(leadId: string, senderId: string, message: string): Promise<ReplyRow> {
    const [reply] = await this.prisma.$transaction([
      this.prisma.leadReply.create({ data: { leadId, senderId, message }, select: REPLY_SELECT }),
      this.prisma.lead.updateMany({
        where: { id: leadId, status: 'new', firstRepliedAt: null },
        data: { firstRepliedAt: new Date() },
      }),
      this.prisma.lead.updateMany({
        where: { id: leadId, status: 'new' },
        data: { status: 'contacted' },
      }),
    ]);
    return reply;
  }
}
