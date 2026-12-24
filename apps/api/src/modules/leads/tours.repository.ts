import { Injectable } from '@nestjs/common';
import type { ReplyTourInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { HANDLER_SELECT } from '../brokerages/brokerages.repository';
import { TOUR_SELECT, type LeadScope } from './leads.repository';

const INVITE_SELECT = {
  ...TOUR_SELECT,
  brokerageId: true,
  assignee: { select: HANDLER_SELECT },
  listing: {
    select: { id: true, addressLine: true, city: true, state: true, postalCode: true },
  },
} satisfies Prisma.LeadSelect;

/** Link chạy tới giờ hẹn. Tin đã đóng hay nhà đã gỡ thì buổi hẹn không còn. */
const openInvite = (tourTokenHash: string) =>
  ({
    tourTokenHash,
    tourStartsAt: { gte: new Date() },
    status: { not: 'closed' },
    listing: { deletedAt: null },
  }) satisfies Prisma.LeadWhereInput;

@Injectable()
export class ToursRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Đổi giờ thì câu trả lời và link cũ không còn đúng nữa. `null` khi ngoài phạm vi được xem. */
  async set(
    id: string,
    scope: LeadScope,
    tour: Required<
      Pick<
        Prisma.LeadUncheckedUpdateManyInput,
        'tourDate' | 'tourPart' | 'tourStartsAt' | 'tourTimeZone' | 'tourTokenHash'
      >
    >,
  ) {
    const { count } = await this.prisma.lead.updateMany({
      where: { id, ...scope },
      data: { ...tour, tourReply: 'waiting', tourReplyNote: '' },
    });
    if (count === 0) return null;
    return this.prisma.lead.findUnique({
      where: { id },
      select: {
        email: true,
        locale: true,
        assignee: { select: { displayName: true } },
        brokerage: { select: { name: true } },
        listing: { select: { addressLine: true, city: true, state: true, postalCode: true } },
      },
    });
  }

  findInvite(tokenHash: string) {
    return this.prisma.lead.findFirst({ where: openInvite(tokenHash), select: INVITE_SELECT });
  }

  async reply(tokenHash: string, { reply, note }: Omit<ReplyTourInput, 'token'>): Promise<boolean> {
    const { count } = await this.prisma.lead.updateMany({
      where: openInvite(tokenHash),
      data: { tourReply: reply, tourReplyNote: note, tourRepliedAt: new Date() },
    });
    return count > 0;
  }
}
