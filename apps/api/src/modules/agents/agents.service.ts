import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ERROR_CODES,
  type Agent,
  type AgentProfile,
  type AgentSummary,
  type AwayPlan,
  type AppLocale,
  type CursorPagination,
  type SetAwayInput,
  type StaffQuery,
  type StaffRole,
  type UpdateAgentProfileInput,
} from '@homes/shared';
import { AccountMailer } from '../../common/auth/account-mailer';
import { nameCursor, readNameCursor } from '../../common/base/name-cursor';
import { cursorPage, ok } from '../../common/base/pagination';
import { awayPeriod, dayOf, usToday } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { BrokeragesService, invalidAssignee } from '../brokerages/brokerages.service';
import { UsersRepository } from '../users/users.repository';
import { type AgentRow, AgentsRepository } from './agents.repository';

type ProfileRow = NonNullable<Awaited<ReturnType<AgentsRepository['findProfile']>>>;

const toAgent = ({ id, displayName, licenseNumber, agentProfile }: AgentRow): Agent => ({
  id,
  name: displayName,
  photoUrl: agentProfile?.photoUrl ?? null,
  bio: agentProfile?.bio ?? '',
  licenseNumber,
});

/** Ảnh chân dung hiện nhỏ, không cần cỡ như ảnh nhà. */
const PHOTO_EDGE = 1200;

@Injectable()
export class AgentsService {
  constructor(
    private readonly agents: AgentsRepository,
    private readonly users: UsersRepository,
    private readonly brokerages: BrokeragesService,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
    private readonly mail: AccountMailer,
    private readonly config: ConfigService<Env, true>,
    private readonly storage: StorageService,
  ) {}

  /** ADMIN thấy mọi nhân viên, quản lý thấy công ty mình. */
  async listStaff({ cursor, limit, text, role }: StaffQuery, user: CurrentUserData) {
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin && !user.brokerageId) return cursorPage([], limit, nameCursor);
    const rows = await this.agents.listStaff({
      brokerageId: isAdmin ? null : user.brokerageId,
      text,
      role,
      after: readNameCursor(cursor),
      take: limit + 1,
    });
    const page = cursorPage(rows, limit, nameCursor);
    return {
      ...page,
      data: page.data.map(({ displayName, lockedAt, awayFrom, awayUntil, ...member }) => ({
        ...member,
        name: displayName,
        isLocked: lockedAt !== null,
        ...awayPeriod({ awayFrom, awayUntil }),
        isSelf: member.id === user.id,
      })),
    };
  }

  async staffDetail(id: string) {
    const [row, newClientCount] = await Promise.all([
      this.agents.findStaff(id),
      this.agents.countNewLeads(id),
    ]);
    if (!row) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Staff member not found', HttpStatus.NOT_FOUND);
    }
    const {
      displayName,
      createdAt,
      lockedAt,
      lockedByManager,
      awayFrom,
      awayUntil,
      awayCover,
      agentProfile,
      _count,
      ...member
    } = row;
    return ok({
      ...member,
      name: displayName,
      createdAt: createdAt.toISOString(),
      isLocked: lockedAt !== null,
      ...(await this.awayPlan(id, { awayFrom, awayUntil, awayCover })),
      isLockedBySupport: lockedAt !== null && !lockedByManager,
      isPublished: agentProfile?.isPublished ?? false,
      homeCount: _count.listings,
      clientCount: _count.assignedLeads,
      newClientCount,
    });
  }

  /** Cho người mất cả điện thoại lẫn mã dự phòng. Gọi lại khi đã gỡ thì không làm gì. */
  async resetMfa(id: string, locale: AppLocale, user: CurrentUserData, ip: string) {
    const member = await this.agents.removeMfa(id);
    if (!member) return;
    await this.audit.record({
      actorId: user.id,
      // Công ty của người bị gỡ: ADMIN gỡ hộ thì quản lý vẫn thấy trong lịch sử.
      brokerageId: member.brokerageId,
      action: 'mfa.reset',
      entity: 'user',
      entityId: id,
      ip,
    });
    const origins = this.config.get('CORS_ORIGINS', { infer: true });
    this.mail.sendAccountMail(
      'mfaRemoved',
      member.email,
      locale,
      webPageUrl(origins, locale, '/login'),
    );
  }

  async changeRole(id: string, role: StaffRole, user: CurrentUserData, ip: string) {
    const from = await this.agents.changeRole(id, role);
    if (from === role) return;
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'staff.role',
      entity: 'user',
      entityId: id,
      ip,
      meta: { changes: [{ field: 'role', from, to: role }] },
    });
  }

  colleagues(user: CurrentUserData) {
    return this.brokerages.colleagues(user);
  }

  private async awayPlan(
    id: string,
    { awayCover, ...days }: Pick<ProfileRow, 'awayFrom' | 'awayUntil' | 'awayCover'>,
  ): Promise<AwayPlan> {
    const period = awayPeriod(days);
    if (!period.awayUntil) return { ...period, cover: null, awayWork: null };
    const from = period.awayFrom ? new Date(period.awayFrom) : usToday();
    return {
      ...period,
      cover: awayCover && { id: awayCover.id, name: awayCover.displayName },
      awayWork: await this.agents.workBetween(id, from, new Date(period.awayUntil)),
    };
  }

  /** Khách đang có vẫn đứng tên người nghỉ; người trực thay chỉ lo giúp tới hết kỳ nghỉ. */
  async setAway(
    id: string,
    { from, until, coverId }: SetAwayInput,
    user: CurrentUserData,
    ip: string,
  ) {
    if (coverId === id) throw invalidAssignee();
    const cover = until && coverId ? await this.brokerages.assignee(coverId, user) : null;
    const away = {
      awayFrom: from && until ? new Date(from) : null,
      awayUntil: until ? new Date(until) : null,
    };
    const old = await this.agents.setAway(id, { ...away, awayCoverId: cover?.id ?? null });
    const oldPeriod = awayPeriod(old);
    const before = {
      ...oldPeriod,
      awayCover: oldPeriod.awayUntil ? (old.awayCover?.displayName ?? null) : null,
    };
    const after = { ...awayPeriod(away), awayCover: cover?.name ?? null };
    const changes = (['awayFrom', 'awayUntil', 'awayCover'] as const)
      .filter((field) => before[field] !== after[field])
      .map((field) => ({ field, from: before[field], to: after[field] }));
    if (changes.length === 0) return;
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'staff.away',
      entity: 'user',
      entityId: id,
      ip,
      meta: { changes },
    });
    if (!cover || !after.awayUntil || cover.id === user.id) return;
    await this.brokerages.notifyStaff(() => Promise.resolve([cover.email]), {
      kind: 'cover',
      name: old.displayName,
      from: after.awayFrom,
      until: after.awayUntil,
    });
  }

  /** Tạm khoá: nhà và khách giữ nguyên người phụ trách, tin mới thì báo cho quản lý. */
  async setLocked(id: string, isLocked: boolean, user: CurrentUserData, ip: string) {
    const result = await this.users.setLocked(id, isLocked, true);
    if (!result || result.isAdmin) throw forbiddenError();
    if (result.isHeld) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'Site support locked this account. Contact them to unlock it.',
        HttpStatus.CONFLICT,
      );
    }
    if (!result.hasChanged) return;
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: isLocked ? 'user.lock' : 'user.unlock',
      entity: 'user',
      entityId: id,
      ip,
    });
    await this.webCache.refresh(['agents', 'listings']);
  }

  /** Thẻ agent còn hiện ở trang nhà, nên làm mới cả hai nhóm trang. */
  async removeFromStaff(id: string, transferToId: string, user: CurrentUserData, ip: string) {
    if (!user.brokerageId) throw forbiddenError();
    const moved = await this.agents.removeFromStaff(id, user.brokerageId, transferToId);
    if (!moved) {
      throw new AppError(
        ERROR_CODES.NOT_FOUND,
        'Choose someone else on your staff',
        HttpStatus.NOT_FOUND,
      );
    }
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'staff.remove',
      entity: 'user',
      entityId: id,
      ip,
      meta: { transferToId, ...moved },
    });
    await this.webCache.refresh(['agents', 'listings']);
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
    const cities = await this.agents.countHomesByCity(page.data.map(({ id }) => id));
    return {
      ...page,
      data: page.data.map((row): AgentSummary => {
        const own = cities.filter(({ agentId }) => agentId === row.id);
        return {
          ...toAgent(row),
          homeCount: own.reduce((sum, { _count }) => sum + _count.id, 0),
          areas: own.map(({ city, state }) => ({ city, state })),
          homePhotos: row.listings.flatMap(({ photos }) => photos.map(({ url }) => url)),
        };
      }),
    };
  }

  async find(id: string) {
    const brokerage = await this.brokerages.findSite();
    const row = brokerage && (await this.agents.findPublished(id, brokerage.id));
    if (!row) throw new AppError(ERROR_CODES.NOT_FOUND, 'Agent not found', HttpStatus.NOT_FOUND);
    const [totals, cities] = await Promise.all([
      this.agents.homeTotals(id),
      this.agents.countHomesByCity([id]),
    ]);
    return ok({
      ...toAgent(row),
      ...totals,
      areas: cities.map(({ city, state }) => ({ city, state })),
    });
  }

  private async toProfile(
    { displayName, licenseNumber, agentProfile, ...away }: ProfileRow,
    { id, brokerageId }: CurrentUserData,
  ): Promise<AgentProfile> {
    const [plan, covering] = await Promise.all([
      this.awayPlan(id, away),
      brokerageId ? this.agents.covering(id, brokerageId) : [],
    ]);
    return {
      name: displayName,
      licenseNumber,
      photoUrl: agentProfile?.photoUrl ?? null,
      bio: agentProfile?.bio ?? '',
      isPublished: agentProfile?.isPublished ?? false,
      ...plan,
      covering: covering.flatMap(({ id, displayName, awayUntil }) => {
        const until = dayOf(awayUntil);
        return until ? [{ id, name: displayName, awayUntil: until }] : [];
      }),
      canUploadPhoto: this.storage.isAvailable,
    };
  }

  async profile(user: CurrentUserData) {
    const row = await this.agents.findProfile(user.id);
    if (!row) throw new AppError(ERROR_CODES.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND);
    return ok(await this.toProfile(row, user));
  }

  /** Thẻ agent còn hiện ở trang nhà, nên làm mới cả hai nhóm trang. */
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
    return ok(await this.toProfile(row, user));
  }

  /** `file` là `null` thì gỡ ảnh. */
  async updatePhoto(file: Buffer | null, user: CurrentUserData) {
    const photo = file && (await this.storage.savePhoto(file, PHOTO_EDGE));
    const row = await this.agents.savePhoto(user.id, photo);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: photo ? 'agent.photo.update' : 'agent.photo.delete',
      entity: 'user',
      entityId: user.id,
    });
    await this.webCache.refresh(['agents', 'listings']);
    return ok(await this.toProfile(row, user));
  }
}
