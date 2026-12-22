import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type AgentProfile,
  type CursorPagination,
  type UpdateAgentProfileInput,
} from '@homes/shared';
import { cursorPage, decodeCursor, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { AgentsRepository } from './agents.repository';

type ProfileRow = NonNullable<Awaited<ReturnType<AgentsRepository['findProfile']>>>;

function toProfile({ displayName, licenseNumber, agentProfile }: ProfileRow): AgentProfile {
  return {
    name: displayName,
    licenseNumber,
    photoUrl: agentProfile?.photoUrl ?? null,
    bio: agentProfile?.bio ?? '',
    isPublished: agentProfile?.isPublished ?? false,
  };
}

@Injectable()
export class AgentsService {
  constructor(
    private readonly agents: AgentsRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
  ) {}

  /** Agent của công ty đứng tên trang. Cursor hỏng thì trả từ đầu, như danh sách nhà. */
  async list({ cursor, limit }: CursorPagination) {
    const brokerage = await this.brokerages.findSite();
    const after = cursor ? decodeCursor(cursor) : null;
    const rows = brokerage
      ? await this.agents.listPublished({
          brokerageId: brokerage.id,
          after: after ? { name: String(after.name), id: String(after.id) } : null,
          take: limit + 1,
        })
      : [];
    const page = cursorPage(rows, limit, ({ displayName, id }) => ({ name: displayName, id }));
    return {
      ...page,
      data: page.data.map(({ id, displayName, licenseNumber, agentProfile }) => ({
        id,
        name: displayName,
        photoUrl: agentProfile?.photoUrl ?? null,
        bio: agentProfile?.bio ?? '',
        licenseNumber,
      })),
    };
  }

  async profile(userId: string) {
    const row = await this.agents.findProfile(userId);
    if (!row) throw new AppError(ERROR_CODES.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND);
    return ok(toProfile(row));
  }

  /** Tên agent còn hiện ở trang nhà, nên làm mới cả hai nhóm trang. */
  async updateProfile(input: UpdateAgentProfileInput, user: CurrentUserData) {
    const row = await this.agents.saveProfile(user.id, input);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'agent.profile.update',
      entity: 'user',
      entityId: user.id,
      meta: { isPublished: input.isPublished },
    });
    await this.webCache.refresh(['agents', 'listings']);
    return ok(toProfile(row));
  }
}
