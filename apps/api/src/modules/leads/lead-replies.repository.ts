import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../../common/base/base.repository';
import { REPLY_SELECT, type ReplyRow } from '../../common/base/replies';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import { sentByClient, type ClientKey, type LeadScope } from './leads.repository';
import { claimThread, clientActed, touchThread } from './place-lead.repository';

@Injectable()
export class LeadRepliesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** `null` khi ngoài phạm vi được xem. */
  findRecipient(id: string, scope: LeadScope) {
    return this.prisma.lead.findFirst({
      where: { AND: [{ id }, scope] },
      select: { email: true, brokerageId: true },
    });
  }

  /** Lời chưa gửi mail, cũ trước. */
  pendingMails() {
    return this.prisma.leadReply.findMany({
      where: { mail: 'pending' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 500,
      select: {
        id: true,
        leadId: true,
        message: true,
        createdAt: true,
        sender: { select: { displayName: true, email: true } },
        lead: {
          select: {
            id: true,
            threadId: true,
            name: true,
            email: true,
            locale: true,
            brokerageId: true,
            listing: { select: { addressLine: true, city: true, state: true } },
            thread: { select: { userId: true, clientSeenAt: true } },
          },
        },
      },
    });
  }

  /** Giữ các lời này cho tiến trình đang chạy. Trả về những lời giữ được. */
  async claimMails(ids: string[], now: Date): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.prisma.leadReply.updateManyAndReturn({
      where: { id: { in: ids }, mail: 'pending' },
      data: { mail: 'sending', mailedAt: now },
      select: { id: true },
    });
    return new Set(rows.map(({ id }) => id));
  }

  async finishMails(ids: string[], mail: 'sent' | 'read' | 'failed'): Promise<void> {
    if (ids.length === 0) return;
    await this.prisma.leadReply.updateMany({ where: { id: { in: ids } }, data: { mail } });
  }

  async failStuckMails(before: Date): Promise<void> {
    await this.prisma.leadReply.updateMany({
      where: { mail: 'sending', mailedAt: { lt: before } },
      data: { mail: 'failed' },
    });
  }

  /** Gửi lại mail đã hỏng. `false` khi lời này ngoài phạm vi được xem, hoặc không hỏng. */
  async retryMail(id: string, leadId: string, scope: LeadScope): Promise<boolean> {
    const { count } = await this.prisma.leadReply.updateMany({
      where: { id, leadId, mail: 'failed', lead: scope },
      data: { mail: 'pending', mailedAt: null },
    });
    return count > 0;
  }

  /**
   * Lưu lời, mail gửi sau. Agent đọc cả cuộc rồi mới trả lời, nên mọi tin đang chờ của khách này đều
   * thành đã liên hệ; tin đã đóng thì vẫn đóng.
   */
  async add(leadId: string, senderId: string, message: string): Promise<ReplyRow> {
    const waiting: Prisma.LeadWhereInput = {
      OR: [{ id: leadId }, { thread: { leads: { some: { id: leadId } } } }],
      status: 'new',
    };
    const [reply] = await this.prisma.$transaction([
      this.prisma.leadReply.create({
        data: { leadId, senderId, message, mail: 'pending' },
        select: REPLY_SELECT,
      }),
      this.prisma.lead.updateMany({
        where: { ...waiting, firstRepliedAt: null },
        data: { firstRepliedAt: new Date() },
      }),
      this.prisma.lead.updateMany({ where: waiting, data: { status: 'contacted' } }),
      touchThread(this.prisma, leadId),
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

  /** Tin của chính khách này, xem `ClientKey`. `null` khi không phải của họ. */
  async findSentLead(id: string, client: ClientKey) {
    const mine = await sentByClient(this.prisma, client);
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
  async addFromClient(leadId: string, client: ClientKey, message: string): Promise<ReplyRow> {
    const senderId = 'userId' in client ? client.userId : null;
    return this.prisma.$transaction(async (tx) => {
      const reply = await tx.leadReply.create({
        data: { leadId, senderId, message, fromClient: true },
        select: REPLY_SELECT,
      });
      await tx.lead.updateMany({
        where: { id: leadId, status: 'contacted' },
        data: { status: 'new' },
      });
      await clientActed(tx, leadId);
      if (senderId) await claimThread(tx, leadId, senderId);
      return reply;
    });
  }
}
