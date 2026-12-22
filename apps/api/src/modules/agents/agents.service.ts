import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ERROR_CODES,
  type AgentProfile,
  type AppLocale,
  type CursorPagination,
  type UpdateAgentProfileInput,
} from '@homes/shared';
import { AccountMailer } from '../../common/auth/account-mailer';
import { cursorPage, decodeCursor, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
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

const nameCursor = ({ displayName, id }: { displayName: string; id: string }) => ({
  name: displayName,
  id,
});
function readNameCursor(cursor?: string) {
  const after = cursor ? decodeCursor(cursor) : null;
  return after && { name: String(after.name), id: String(after.id) };
}

@Injectable()
export class AgentsService {
  constructor(
    private readonly agents: AgentsRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
    private readonly mail: AccountMailer,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** ADMIN thấy mọi nhân viên, quản lý thấy công ty mình. */
  async listStaff({ cursor, limit }: CursorPagination, user: CurrentUserData) {
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin && !user.brokerageId) return cursorPage([], limit, nameCursor);
    const rows = await this.agents.listStaff({
      brokerageId: isAdmin ? null : user.brokerageId,
      after: readNameCursor(cursor),
      take: limit + 1,
    });
    const page = cursorPage(rows, limit, nameCursor);
    return {
      ...page,
      data: page.data.map(({ displayName, ...member }) => ({
        ...member,
        name: displayName,
        isSelf: member.id === user.id,
      })),
    };
  }

  /** Cho người mất cả điện thoại lẫn mã dự phòng. Gọi lại khi đã gỡ thì không làm gì. */
  async resetMfa(id: string, locale: AppLocale, user: CurrentUserData, ip: string) {
    const email = await this.agents.removeMfa(id);
    if (!email) return;
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'mfa.reset',
      entity: 'user',
      entityId: id,
      ip,
    });
    const origins = this.config.get('CORS_ORIGINS', { infer: true });
    this.mail.sendAccountMail('mfaRemoved', email, locale, webPageUrl(origins, locale, '/login'));
  }

  /** Agent của công ty đứng tên trang. Cursor hỏng thì trả từ đầu, như danh sách nhà. */
  async list({ cursor, limit }: CursorPagination) {
    const brokerage = await this.brokerages.findSite();
    const rows = brokerage
      ? await this.agents.listPublished({
          brokerageId: brokerage.id,
          after: readNameCursor(cursor),
          take: limit + 1,
        })
      : [];
    const page = cursorPage(rows, limit, nameCursor);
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
