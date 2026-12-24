import { z } from 'zod';
import { cursorMetaSchema, cursorPaginationSchema } from './pagination';

/** Mọi thao tác ghi vào `AuditLog`, theo nhóm lọc ở trang lịch sử. */
export const ACTIVITY_ACTIONS = {
  homes: [
    'listing.create',
    'listing.update',
    'listing.assign',
    'listing.delete',
    'listing.restore',
    'listing.photo.add',
    'listing.photo.update',
    'listing.photo.delete',
    'listing.open-house.add',
    'listing.open-house.remove',
    'listing.report.share',
    'listing.report.stop',
  ],
  people: [
    'staff.invite',
    'staff.invite.cancel',
    'staff.join',
    'staff.role',
    'staff.remove',
    'staff.away',
    'mfa.reset',
    'user.update',
    'user.lock',
    'user.unlock',
  ],
  clients: [
    'lead.create',
    'lead.update',
    'lead.tour',
    'lead.homes',
    'lead.reply',
    'lead.assign',
    'lead.export',
    'seller-request.update',
    'seller-request.assign',
    'seller-request.reply',
    'seller-request.listing',
  ],
  accounts: [
    'agent.profile.update',
    'agent.photo.update',
    'agent.photo.delete',
    'mfa.enable',
    'mfa.disable',
    'mfa.backup-codes.renew',
    'passkey.add',
    'passkey.remove',
    'user.rename',
    'brokerage.update',
    'password.change',
    'session.end',
  ],
  /** Mở xem dữ liệu cá nhân. Rất nhiều dòng nên chỉ hiện khi chọn nhóm này. */
  views: ['lead.list', 'lead.view', 'seller-request.list', 'user.list', 'user.view', 'user.export'],
} as const;

export const ACTIVITY_TYPES = ['homes', 'people', 'clients', 'accounts', 'views'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[ActivityType][number];

const activityActionSchema = z.enum(ACTIVITY_TYPES.flatMap((type) => [...ACTIVITY_ACTIONS[type]]));

const activityValueSchema = z.union([z.string(), z.number()]).nullable();
export const activityChangeSchema = z.object({
  field: z.string(),
  from: activityValueSchema,
  to: activityValueSchema,
});
export type ActivityChange = z.infer<typeof activityChangeSchema>;

export const activityQuerySchema = cursorPaginationSchema.extend({
  type: z.enum(ACTIVITY_TYPES).optional(),
  /** Việc người này làm, và việc người khác làm với tài khoản của họ. */
  personId: z.string().min(1).max(100).optional(),
});
export type ActivityQuery = z.infer<typeof activityQuerySchema>;

export const activitySchema = z.object({
  id: z.string(),
  action: activityActionSchema,
  at: z.string(),
  /** `null` khi hệ thống tự làm hoặc tài khoản không còn. */
  actorName: z.string().nullable(),
  /** Nhà hoặc người bị tác động. Khách thì `label` trống: tên họ không nằm trong nhật ký. */
  subject: z
    .object({
      id: z.string(),
      kind: z.enum(['home', 'person', 'client']),
      label: z.string(),
      /** Nhà hoặc tài khoản đã xoá, không mở được nữa. */
      isDeleted: z.boolean(),
    })
    .nullable(),
  changes: z.array(activityChangeSchema),
});
export type Activity = z.infer<typeof activitySchema>;
export const activityPageSchema = z.object({
  data: z.array(activitySchema),
  meta: cursorMetaSchema,
});
