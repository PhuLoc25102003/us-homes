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

const SUBJECTS = [
  { entity: 'listing', kind: 'home', names: 'listings' },
  { entity: 'user', kind: 'person', names: 'users' },
  { entity: 'lead', kind: 'client', names: 'clients' },
] as const;

/** Dòng ghi trước khi có giá trị cũ và mới thì không có `changes`. */
const metaSchema = z.object({ changes: z.array(activityChangeSchema) });

@Injectable()
export class ActivityService {
  constructor(private readonly activity: ActivityRepository) {}

  /** ADMIN thấy mọi công ty, quản lý thấy công ty mình. */
  list(query: ActivityQuery, user: CurrentUserData) {
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin && !user.brokerageId) return newestPage<never>([], query.limit);
    // Chỉ quản lý mở được hồ sơ khách của công ty; ADMIN không đọc dữ liệu khách.
    return this.page(
      query,
      { brokerageId: isAdmin ? null : user.brokerageId },
      isAdmin ? null : user.brokerageId,
    );
  }

  /** Quyền sửa nhà do `OwnershipGuard` kiểm tra trước. */
  ofListing(listingId: string, query: CursorPagination) {
    return this.page(query, { brokerageId: null, listingId });
  }

  /** `clientsOf`: công ty mà người xem mở được hồ sơ khách. `null` thì không kèm đường tới khách. */
  private async page(
    query: ActivityQuery,
    scope: Parameters<ActivityRepository['list']>[1],
    clientsOf: string | null = null,
  ) {
    const page = newestPage(await this.activity.list(query, scope), query.limit);
    const idsOf = (entity: string) =>
      page.data.flatMap((row) => (row.entity === entity && row.entityId ? [row.entityId] : []));
    const { users, listings, clients } = await this.activity.findNames(
      [...page.data.flatMap(({ actorId }) => actorId ?? []), ...idsOf('user')],
      idsOf('listing'),
      clientsOf ? { ids: idsOf('lead'), brokerageId: clientsOf } : null,
    );
    const subjectOf = (entity: string, id: string | null): Activity['subject'] => {
      const source = SUBJECTS.find((item) => item.entity === entity);
      const found = id && source && { users, listings, clients }[source.names].get(id);
      return found ? { id, kind: source.kind, ...found } : null;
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
