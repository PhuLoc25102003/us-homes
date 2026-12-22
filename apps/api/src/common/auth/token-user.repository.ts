import { Injectable } from '@nestjs/common';
import type { Role } from '@homes/shared';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { BaseRepository } from '../base/base.repository';

export interface TokenUser {
  id: string;
  role: Role;
  brokerageId: string | null;
  mfaEnabled: boolean;
}

@Injectable()
export class TokenUserRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  findActiveById(id: string): Promise<TokenUser | null> {
    return this.prisma.user.findFirst({
      // Tài khoản bị khoá coi như không còn hiệu lực.
      where: { id, deletedAt: null, lockedAt: null },
      select: { id: true, role: true, brokerageId: true, mfaEnabled: true },
    });
  }

  findStatus(id: string): Promise<{
    deletedAt: Date | null;
    lockedAt: Date | null;
    emailVerified: boolean;
  } | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: { deletedAt: true, lockedAt: true, emailVerified: true },
    });
  }

  async isActiveEmail(email: string): Promise<boolean> {
    return (await this.prisma.user.count({ where: { email, deletedAt: null } })) > 0;
  }

  async markEmailVerified(id: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { emailVerified: true },
      select: { id: true },
    });
  }
}
