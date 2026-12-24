import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import { REPLY_SELECT, sentByUser, type LeadScope } from './leads.repository';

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
        brokerageId: true,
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

  /** Tài khoản của khách đã gửi tin; có `among` thì chỉ tìm trong đó. Cùng điều kiện với `sentByUser`. */
  async findClientUsers(leadId: string, among?: string[]): Promise<string[]> {
    const { senderId, email } = await this.prisma.lead.findUniqueOrThrow({
      where: { id: leadId },
      select: { senderId: true, email: true },
    });
    const users = await this.prisma.user.findMany({
      where: {
        ...(among && { id: { in: among } }),
        deletedAt: null,
        OR: [
          ...(senderId ? [{ id: senderId }] : []),
          ...(email ? [{ email, emailVerified: true }] : []),
        ],
      },
      select: { id: true },
    });
    return users.map(({ id }) => id);
  }

  /** Tin do chính người này gửi. `null` khi không phải của họ. */
  async findSentLead(id: string, userId: string) {
    const mine = await sentByUser(this.prisma, userId);
    return this.prisma.lead.findFirst({
      where: { AND: [{ id }, mine] },
      select: {
        status: true,
        brokerageId: true,
        assignee: { select: HANDLER_SELECT },
        listing: { select: { addressLine: true, city: true, state: true } },
        replies: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: { fromClient: true },
        },
      },
    });
  }

  /** Khách viết thì tin lại chờ công ty trả lời. Tin đã đóng thì vẫn đóng, để giữ kết quả đã ghi. */
  async addFromClient(leadId: string, senderId: string, message: string): Promise<ReplyRow> {
    const [reply] = await this.prisma.$transaction([
      this.prisma.leadReply.create({
        data: { leadId, senderId, message, fromClient: true },
        select: REPLY_SELECT,
      }),
      this.prisma.lead.updateMany({
        where: { id: leadId, status: 'contacted' },
        data: { status: 'new' },
      }),
    ]);
    return reply;
  }
}
