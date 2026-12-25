import { z } from 'zod';
import { cursorMetaSchema, pageMetaSchema, pagePaginationSchema } from './pagination';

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

/** Việc cần để mắt: khó hoàn tác, liên quan tới quyền, hoặc đưa dữ liệu khách ra ngoài. */
export const IMPORTANT_ACTIONS: readonly ActivityAction[] = [
  'listing.delete',
  'listing.assign',
  'staff.join',
  'staff.role',
  'staff.remove',
  'mfa.reset',
  'mfa.disable',
  'user.update',
  'user.lock',
  'user.unlock',
  'lead.export',
  'lead.assign',
  'seller-request.assign',
  'brokerage.update',
];

/**
 * Việc lặp lại liên tục: mở lại hộp thư, thêm mười tấm ảnh. Cùng một người làm trong một giờ thì cộng
 * dồn vào một dòng, để việc quan trọng không bị chìm.
 */
export const MERGED_ACTIONS: readonly ActivityAction[] = [
  'lead.list',
  'lead.view',
  'seller-request.list',
  'user.list',
  'user.view',
  'listing.photo.add',
  'listing.photo.update',
];

const activityActionSchema = z.enum(ACTIVITY_TYPES.flatMap((type) => [...ACTIVITY_ACTIONS[type]]));

const activityValueSchema = z.union([z.string(), z.number()]).nullable();
export const activityChangeSchema = z.object({
  field: z.string(),
  from: activityValueSchema,
  to: activityValueSchema,
});
export type ActivityChange = z.infer<typeof activityChangeSchema>;

export const ACTIVITY_FILTERS = ['important', ...ACTIVITY_TYPES] as const;
export type ActivityFilterType = (typeof ACTIVITY_FILTERS)[number];
/** Số ngày gần đây được chọn. */
export const ACTIVITY_DAYS = [1, 7, 30, 90] as const;

export const activityQuerySchema = pagePaginationSchema.extend({
  type: z.enum(ACTIVITY_FILTERS).optional(),
  days: z.coerce.number().int().min(1).max(366).optional(),
  /** Chỉ có tác dụng với ADMIN: quản lý luôn chỉ thấy công ty mình. */
  brokerageId: z.string().min(1).max(100).optional(),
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
  /**
   * Nhà, người, khách hoặc chủ nhà bị tác động. Khách mua thì `label` là căn họ hỏi, chủ nhà thì trống:
   * tên của họ không nằm trong nhật ký.
   */
  subject: z
    .object({
      id: z.string(),
      kind: z.enum(['home', 'person', 'client', 'seller']),
      label: z.string(),
      /** Nhà hoặc tài khoản đã xoá, không mở được nữa. */
      isDeleted: z.boolean(),
    })
    .nullable(),
  changes: z.array(activityChangeSchema),
  /** Phần đã sửa của một khách, chỉ có tên trường. Nội dung ghi chú không nằm trong nhật ký. */
  edited: z.array(z.string()),
  /** Trạng thái mới của khách, khi lần đó có đổi trạng thái. */
  status: z.string().nullable(),
  /** Số người trong danh sách đã mở hoặc đã tải. */
  count: z.number().nullable(),
  /** Đã làm bao nhiêu lần trong giờ đó. */
  times: z.number(),
});
export type Activity = z.infer<typeof activitySchema>;
export const activityPageSchema = z.object({
  data: z.array(activitySchema),
  meta: pageMetaSchema,
});
/** Lịch sử của một căn nhà. */
export const listingHistorySchema = z.object({
  data: z.array(activitySchema),
  meta: cursorMetaSchema,
});
