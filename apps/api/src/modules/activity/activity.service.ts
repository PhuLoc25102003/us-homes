import { Injectable } from '@nestjs/common';
import {
  activityChangeSchema,
  type Activity,
  type ActivityAction,
  type ActivityQuery,
  type CursorPagination,
} from '@homes/shared';
import { z } from 'zod';
import { newestPage } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ActivityRepository } from './activity.repository';

/** Dòng ghi trước khi có giá trị cũ và mới thì không có `changes`. */
const metaSchema = z.object({ changes: z.array(activityChangeSchema) });

@Injectable()
export class ActivityService {
  constructor(private readonly activity: ActivityRepository) {}

  /** ADMIN thấy mọi công ty, quản lý thấy công ty mình. */
  list(query: ActivityQuery, user: CurrentUserData) {
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin && !user.brokerageId) return newestPage<never>([], query.limit);
    return this.page(query, { brokerageId: isAdmin ? null : user.brokerageId });
  }

  /** Quyền sửa nhà do `OwnershipGuard` kiểm tra trước. */
  ofListing(listingId: string, query: CursorPagination) {
    return this.page(query, { brokerageId: null, listingId });
  }

  private async page(query: ActivityQuery, scope: Parameters<ActivityRepository['list']>[1]) {
    const page = newestPage(await this.activity.list(query, scope), query.limit);
    const idsOf = (entity: string) =>
      page.data.flatMap((row) => (row.entity === entity && row.entityId ? [row.entityId] : []));
    const { users, listings } = await this.activity.findNames(
      [...page.data.flatMap(({ actorId }) => actorId ?? []), ...idsOf('user')],
      idsOf('listing'),
    );
    const subjectOf = (entity: string, id: string | null): Activity['subject'] => {
      if (!id || (entity !== 'listing' && entity !== 'user')) return null;
      const found = (entity === 'listing' ? listings : users).get(id);
      return found ? { id, kind: entity === 'listing' ? 'home' : 'person', ...found } : null;
    };
    return {
      ...page,
      data: page.data.map(
        ({ id, action, actorId, entity, entityId, meta, createdAt }): Activity => ({
          id,
          action: action as ActivityAction,
          at: createdAt.toISOString(),
          actorName: (actorId && users.get(actorId)?.label) || null,
          subject: subjectOf(entity, entityId),
          changes: metaSchema.safeParse(meta).data?.changes ?? [],
        }),
      ),
    };
  }
}
