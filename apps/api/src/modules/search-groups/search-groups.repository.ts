import { Injectable } from '@nestjs/common';
import { SEARCH_GROUP_MAX, type SearchGroupHomesQuery } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { pageOf } from '../../common/base/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { cardSelect } from '../listings/listings.repository';

const MEMBERS = {
  where: { user: { deletedAt: null } },
  orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
  select: { userId: true, user: { select: { displayName: true } } },
} satisfies Prisma.SearchGroup$membersArgs;

export type JoinResult = 'joined' | 'invalid' | 'busy' | 'full';

const openInvite = (inviteHash: string, now: Date) => ({
  inviteHash,
  inviteExpiresAt: { gt: now },
});

@Injectable()
export class SearchGroupsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Người trong nhóm của `userId`, ai vào trước đứng trước. `null` khi chưa ở nhóm nào. */
  async membersWith(userId: string) {
    const row = await this.prisma.searchGroupMember.findUnique({
      where: { userId },
      select: { group: { select: { members: MEMBERS } } },
    });
    return row?.group.members ?? null;
  }

  async membersByInvite(inviteHash: string, now: Date) {
    const group = await this.prisma.searchGroup.findFirst({
      where: openInvite(inviteHash, now),
      select: { members: MEMBERS },
    });
    return group?.members ?? null;
  }

  /** Chưa có nhóm thì lập luôn. Hai lần bấm cùng lúc: `upsert` theo `userId` nên chỉ một nhóm. */
  async saveInvite(userId: string, inviteHash: string, inviteExpiresAt: Date): Promise<void> {
    const invite = { inviteHash, inviteExpiresAt };
    await this.prisma.searchGroupMember.upsert({
      where: { userId },
      create: { user: { connect: { id: userId } }, group: { create: invite } },
      update: { group: { update: invite } },
      select: { userId: true },
    });
  }

  /**
   * Câu UPDATE đầu vừa khoá nhóm vừa dùng hết mã, nên một link chỉ một người vào được. Không vào
   * được thì huỷ cả transaction để link còn nguyên. Đang ở nhóm chỉ có mình thì bỏ nhóm đó.
   */
  async join(userId: string, inviteHash: string, now: Date): Promise<JoinResult> {
    const closed = { inviteHash: null, inviteExpiresAt: null };
    return this.prisma.$transaction(async (tx) => {
      const group = await tx.searchGroup.findFirst({
        where: openInvite(inviteHash, now),
        select: { id: true, members: { select: { userId: true } } },
      });
      if (!group) return 'invalid';
      const mine = await tx.searchGroupMember.findUnique({
        where: { userId },
        select: { groupId: true, group: { select: { _count: { select: { members: true } } } } },
      });
      if (mine && (mine.groupId === group.id || mine.group._count.members > 1)) return 'busy';
      if (group.members.length >= SEARCH_GROUP_MAX) return 'full';

      const { count } = await tx.searchGroup.updateMany({
        where: { id: group.id, ...openInvite(inviteHash, now) },
        data: closed,
      });
      if (count === 0) return 'invalid';
      if (mine) await tx.searchGroup.deleteMany({ where: { id: mine.groupId } });
      await tx.searchGroupMember.create({
        data: { userId, groupId: group.id },
        select: { userId: true },
      });
      return 'joined';
    });
  }

  /** Huỷ luôn link đang mở: người rời đi có thể còn giữ nó. */
  async leave(userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const mine = await tx.searchGroupMember.findUnique({
        where: { userId },
        select: { groupId: true },
      });
      if (!mine) return;
      await tx.searchGroupMember.deleteMany({ where: { userId } });
      const id = mine.groupId;
      await tx.searchGroup.updateMany({
        where: { id },
        data: { inviteHash: null, inviteExpiresAt: null },
      });
      await tx.searchGroup.deleteMany({ where: { id, members: { none: {} } } });
    });
  }

  /** Nhà nhiều người trong nhóm cùng lưu đứng trước, rồi tới nhà mới lưu. Xếp và cắt trong database. */
  async homes(userIds: string[], query: SearchGroupHomesQuery) {
    const savedByGroup = { userId: { in: userIds } };
    const total = await this.prisma.listing.count({
      where: { deletedAt: null, saved: { some: savedByGroup } },
    });
    const { skip, meta } = pageOf(query, total);
    const ranked = await this.prisma.savedHome.groupBy({
      by: ['listingId'],
      where: { ...savedByGroup, listing: { deletedAt: null } },
      orderBy: [
        { _count: { userId: 'desc' } },
        { _max: { createdAt: 'desc' } },
        { listingId: 'asc' },
      ],
      skip,
      take: query.limit,
    });
    const ids = ranked.map(({ listingId }) => listingId);
    const rows = await this.prisma.listing.findMany({
      where: { id: { in: ids } },
      select: { ...cardSelect(), saved: { where: savedByGroup, select: { userId: true } } },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return { rows: ids.flatMap((id) => byId.get(id) ?? []), meta };
  }
}
