import { Injectable } from '@nestjs/common';
import type { CursorPagination } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { olderThan } from '../../common/base/pagination';
import { REPLY_SELECT, type ReplyRow } from '../../common/base/replies';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import {
  readSelect,
  SALE_SELECT,
  scopeWhere,
  type RequestScope,
} from './seller-requests.repository';

/** Việc bán nhà sau khi đã gửi yêu cầu: lời hai bên và căn nhà đã đăng. */
@Injectable()
export class SalesRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Yêu cầu do chính người này gửi, mới nhất trước. */
  listMine(userId: string, { cursor, limit }: CursorPagination) {
    return this.prisma.sellerRequest.findMany({
      where: { AND: [{ senderId: userId }, olderThan(cursor)] },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        address: true,
        createdAt: true,
        ...SALE_SELECT,
        brokerage: { select: { name: true } },
        assignee: { select: { displayName: true } },
      },
    });
  }

  /** `null` khi không phải của người này. */
  findMine(id: string, userId: string) {
    return this.prisma.sellerRequest.findFirst({
      where: { id, senderId: userId },
      select: {
        status: true,
        brokerageId: true,
        listingId: true,
        assignee: { select: HANDLER_SELECT },
        replies: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: { fromClient: true },
        },
      },
    });
  }

  /** `null` khi ngoài phạm vi được xem. */
  find(id: string, scope: RequestScope, userId: string) {
    return this.prisma.sellerRequest.findFirst({
      where: { AND: [{ id }, scopeWhere(scope)] },
      select: {
        status: true,
        address: true,
        locale: true,
        sender: { select: { id: true, email: true, emailVerified: true, deletedAt: true } },
        ...readSelect(userId),
        ...SALE_SELECT,
      },
    });
  }

  findWriter(id: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { displayName: true, email: true },
    });
  }

  /** Nhân viên viết thì việc đang chờ thành đã liên hệ; chủ nhà viết thì lại chờ. Việc đã đóng vẫn đóng. */
  async addReply(
    requestId: string,
    senderId: string,
    message: string,
    fromClient: boolean,
  ): Promise<ReplyRow> {
    const [reply] = await this.prisma.$transaction([
      this.prisma.sellerReply.create({
        data: { requestId, senderId, message, fromClient },
        select: REPLY_SELECT,
      }),
      this.prisma.sellerRequest.updateMany({
        where: { id: requestId, status: fromClient ? 'contacted' : 'new' },
        data: { status: fromClient ? 'new' : 'contacted' },
      }),
      this.prisma.sellerRequest.updateMany({
        where: { id: requestId },
        data: { hasNews: fromClient },
      }),
      // Chủ nhà viết thì ai cũng phải mở lại mới tính là đã đọc.
      this.prisma.sellerRequestRead.updateMany({
        where: { requestId: fromClient ? requestId : '' },
        data: { isCurrent: false },
      }),
    ]);
    return reply;
  }

  /** Agent chỉ gắn nhà của mình, quản lý gắn nhà của cả công ty. */
  findHome(id: string, { brokerageId, agentId }: RequestScope) {
    return this.prisma.listing.findFirst({
      where: { id, brokerageId, deletedAt: null, ...(agentId && { agentId }) },
      select: SALE_SELECT.listing.select,
    });
  }

  async setHome(id: string, scope: RequestScope, listingId: string | null): Promise<boolean> {
    const { count } = await this.prisma.sellerRequest.updateMany({
      where: { AND: [{ id }, scopeWhere(scope)] },
      data: { listingId },
    });
    return count > 0;
  }
}
