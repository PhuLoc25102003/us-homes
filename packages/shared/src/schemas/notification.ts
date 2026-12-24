import { z } from 'zod';
import { envelope } from './api';
import { listingStatusSchema } from './listing';

/** Chuông chỉ giữ việc gần đây. Danh sách đầy đủ nằm ở hộp thư và trang nhà đã lưu. */
export const MAX_NOTIFICATIONS = 20;
export const NOTIFICATION_DAYS = 30;

const base = z.object({
  id: z.string(),
  /** Mã để đánh dấu đã đọc. Cùng một khách trả lời lần nữa là việc mới, mã khác. */
  key: z.string(),
  at: z.string(),
  /** Chưa mở chuông kể từ lúc việc này xảy ra. */
  isNew: z.boolean(),
  /** Đã bấm vào, hoặc đã bấm "đánh dấu tất cả đã đọc". */
  isRead: z.boolean(),
});

/** Đủ để dựng link tới trang nhà. */
const homeSchema = z.object({
  id: z.string(),
  addressLine: z.string(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
});

/**
 * Không nêu tên hay liên hệ của khách: chuông tự tải lại liên tục, còn xem thông tin khách thì phải
 * mở hộp thư, nơi có ghi nhật ký.
 */
export const notificationSchema = z.discriminatedUnion('kind', [
  // Nhà đã lưu.
  base.extend({
    kind: z.literal('price_cut'),
    home: homeSchema,
    priceUsd: z.number(),
    cutUsd: z.number(),
  }),
  base.extend({ kind: z.literal('home_status'), home: homeSchema, status: listingStatusSchema }),
  base.extend({
    kind: z.literal('open_house'),
    home: homeSchema,
    startsAt: z.string(),
    timeZone: z.string(),
  }),
  /** Công ty trả lời tin mình đã gửi. */
  base.extend({ kind: z.literal('agent_reply'), home: homeSchema, leadId: z.string() }),
  /** Agent chọn vài căn nhà cho mình. */
  base.extend({ kind: z.literal('homes_sent'), leadId: z.string(), count: z.number() }),
  /** Công ty trả lời về căn nhà mình muốn bán. */
  base.extend({ kind: z.literal('seller_reply'), requestId: z.string(), address: z.string() }),
  // Khách của nhân viên.
  base.extend({ kind: z.literal('new_client'), home: homeSchema, leadId: z.string() }),
  /** Khách viết tiếp trong tin cũ. */
  base.extend({ kind: z.literal('client_reply'), home: homeSchema, leadId: z.string() }),
  base.extend({
    kind: z.literal('visit_reply'),
    home: homeSchema,
    leadId: z.string(),
    accepted: z.boolean(),
  }),
  base.extend({ kind: z.literal('homes_answered'), leadId: z.string() }),
  base.extend({ kind: z.literal('seller_request'), requestId: z.string() }),
  /** Chủ nhà viết tiếp trong yêu cầu bán. */
  base.extend({ kind: z.literal('seller_message'), requestId: z.string() }),
]);
export type Notification = z.infer<typeof notificationSchema>;

export const notificationListResponseSchema = envelope(z.array(notificationSchema));

export const readNotificationsSchema = z.object({
  keys: z.array(z.string().min(1).max(200)).min(1).max(MAX_NOTIFICATIONS),
});
export type ReadNotificationsInput = z.infer<typeof readNotificationsSchema>;

/** Đã xem tới mốc nào. Việc xảy ra sau mốc này vẫn là mới. */
export const seenNotificationsSchema = z.object({ upTo: z.iso.datetime() });
export type SeenNotificationsInput = z.infer<typeof seenNotificationsSchema>;
