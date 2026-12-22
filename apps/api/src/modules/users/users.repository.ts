import { Injectable } from '@nestjs/common';
import type { AuthUser, RegisterInput } from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

const UNIQUE_VIOLATION = 'P2002';

const ACCOUNT_SELECT = {
  id: true,
  email: true,
  displayName: true,
  role: true,
  tokenVersion: true,
  lockedAt: true,
} as const;

type NewUser = Pick<RegisterInput, 'email' | 'displayName'> & { passwordHash: string };
export type Account = AuthUser & { tokenVersion: number; lockedAt: Date | null };
export type UserCredentials = Account & { passwordHash: string | null };

export function toAuthUser({ id, email, displayName, role }: AuthUser): AuthUser {
  return { id, email, displayName, role };
}

@Injectable()
export class UsersRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Trả `false` nếu email đã tồn tại. Người đăng ký luôn là BUYER, vai trò khác do ADMIN cấp. */
  async createIfEmailFree(data: NewUser): Promise<boolean> {
    try {
      await this.prisma.user.create({ data: { ...data, role: 'BUYER' }, select: { id: true } });
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_VIOLATION
      ) {
        return false;
      }
      throw error;
    }
  }

  findCredentialsByEmail(email: string): Promise<UserCredentials | null> {
    return this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { ...ACCOUNT_SELECT, passwordHash: true },
    });
  }

  findAccount(id: string): Promise<Account | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: ACCOUNT_SELECT,
    });
  }
}
