import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  SEARCH_GROUP_INVITE_DAYS,
  type SearchGroupHomesQuery,
  type SearchGroupMember,
} from '@homes/shared';
import { ok, pageOf } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import { toCard } from '../listings/listings.service';
import { SearchGroupsRepository } from './search-groups.repository';

const INVITE_MS = SEARCH_GROUP_INVITE_DAYS * 86_400_000;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

type Members = NonNullable<Awaited<ReturnType<SearchGroupsRepository['membersWith']>>>;

const toMember =
  (me: string) =>
  ({ userId, user }: Members[number]): SearchGroupMember => ({
    name: user.displayName,
    isMe: userId === me,
  });

const linkInvalid = () =>
  new AppError(
    ERROR_CODES.LINK_INVALID,
    'This invite is invalid or has expired',
    HttpStatus.BAD_REQUEST,
  );
const inGroup = () =>
  new AppError(ERROR_CODES.CONFLICT, 'You already share homes with someone', HttpStatus.CONFLICT);

@Injectable()
export class SearchGroupsService {
  constructor(private readonly groups: SearchGroupsRepository) {}

  async find(userId: string) {
    const members = await this.groups.membersWith(userId);
    return ok(members && { members: members.map(toMember(userId)) });
  }

  async homes(userId: string, query: SearchGroupHomesQuery) {
    const members = await this.groups.membersWith(userId);
    if (!members) return { data: [], meta: pageOf(query, 0).meta };
    const { rows, meta } = await this.groups.homes(
      members.map((member) => member.userId),
      query,
    );
    const data = rows.map(({ saved, ...listing }) => ({
      ...toCard(listing),
      savedBy: members
        .filter((member) => saved.some((row) => row.userId === member.userId))
        .map(toMember(userId)),
    }));
    return { data, meta };
  }

  async invite(userId: string) {
    const token = randomBytes(32).toString('base64url');
    await this.groups.saveInvite(userId, hashToken(token), new Date(Date.now() + INVITE_MS));
    return ok({ token });
  }

  async offer(userId: string, token: string) {
    const members = await this.groups.membersByInvite(hashToken(token), new Date());
    if (!members?.length) throw linkInvalid();
    if (members.some((member) => member.userId === userId)) throw inGroup();
    return ok({ names: members.map(({ user }) => user.displayName) });
  }

  async join(userId: string, token: string): Promise<void> {
    const result = await this.groups.join(userId, hashToken(token), new Date());
    if (result === 'invalid') throw linkInvalid();
    if (result === 'busy') throw inGroup();
    if (result === 'full') {
      throw new AppError(
        ERROR_CODES.UNPROCESSABLE_ENTITY,
        'This group is full',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  leave(userId: string): Promise<void> {
    return this.groups.leave(userId);
  }
}
