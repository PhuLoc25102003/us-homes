import { Injectable } from '@nestjs/common';
import {
  activityChangeSchema,
  type Activity,
  type ActivityAction,
  type ActivityQuery,
  type CursorPagination,
} from '@homes/shared';
import { z } from 'zod';
import { newestPage, pageOf } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ActivityRepository } from './activity.repository';

const SUBJECTS = [
  { entity: 'listing', kind: 'home', names: 'listings' },
  { entity: 'user', kind: 'person', names: 'users' },
  { entity: 'lead', kind: 'client', names: 'clients' },
  { entity: 'seller-request', kind: 'seller', names: 'sellers' },
] as const;

/** Dòng cũ thiếu phần nào thì bỏ qua phần đó. */
const metaSchema = z.object({
  changes: z.array(activityChangeSchema).catch([]),
  fields: z.array(z.string()).catch([]),
  status: z.string().nullable().catch(null),
  count: z.number().nullable().catch(null),
  times: z.number().catch(1),
});

type Rows = Awaited<ReturnType<ActivityRepository['ofListing']>>;

@Injectable()
export class ActivityService {
  constructor(private readonly activity: ActivityRepository) {}

  /** ADMIN thấy mọi công ty, quản lý thấy công ty mình. */
  async list(query: ActivityQuery, user: CurrentUserData) {
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin && !user.brokerageId) return { data: [], meta: pageOf(query, 0).meta };
    const brokerageId = isAdmin ? (query.brokerageId ?? null) : user.brokerageId;
    const { skip, meta } = pageOf(query, await this.activity.count(query, brokerageId));
    const rows = await this.activity.list(query, brokerageId, skip, query.limit);
    // Chỉ quản lý mở được hồ sơ khách của công ty; ADMIN không đọc dữ liệu khách.
    return { data: await this.describe(rows, isAdmin ? null : user.brokerageId), meta };
  }

  /** Quyền sửa nhà do `OwnershipGuard` kiểm tra trước. */
  async ofListing(listingId: string, query: CursorPagination) {
    const page = newestPage(await this.activity.ofListing(listingId, query), query.limit);
    return { ...page, data: await this.describe(page.data, null) };
  }

  /** `clientsOf`: công ty mà người xem mở được hồ sơ khách. `null` thì không kèm đường tới khách. */
  private async describe(rows: Rows, clientsOf: string | null): Promise<Activity[]> {
    const idsOf = (entity: string) =>
      rows.flatMap((row) => (row.entity === entity && row.entityId ? [row.entityId] : []));
    const names = await this.activity.findNames(
      [...rows.flatMap(({ actorId }) => actorId ?? []), ...idsOf('user')],
      idsOf('listing'),
      clientsOf
        ? { leadIds: idsOf('lead'), sellerIds: idsOf('seller-request'), brokerageId: clientsOf }
        : null,
    );
    const subjectOf = (entity: string, id: string | null): Activity['subject'] => {
      const source = SUBJECTS.find((item) => item.entity === entity);
      const found = id && source && names[source.names].get(id);
      return found ? { id, kind: source.kind, ...found } : null;
    };
    return rows.map(({ id, action, actorId, entity, entityId, meta, createdAt }) => {
      const { changes, fields, status, count, times } = metaSchema.parse(meta ?? {});
      return {
        id,
        action: action as ActivityAction,
        at: createdAt.toISOString(),
        actorName: (actorId && names.users.get(actorId)?.label) || null,
        subject: subjectOf(entity, entityId),
        changes,
        edited: fields.filter((field) => field !== 'status'),
        status: fields.includes('status') ? status : null,
        count,
        times,
      };
    });
  }
}
