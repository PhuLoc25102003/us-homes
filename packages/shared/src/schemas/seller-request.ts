import { z } from 'zod';
import { assignedAgentSchema } from './agent';
import { envelope } from './api';
import { turnstileTokenSchema } from './bot-check';
import { followUpSchema, leadReplySchema, usPhoneSchema } from './lead';
import { appLocaleSchema } from './auth';
import { listingCardSchema } from './listing';
import { cursorMetaSchema } from './pagination';

/**
 * Chủ nhà hỏi giá bán. TCPA: gọi hoặc nhắn SMS cần đồng ý rõ ràng, nên luôn bắt buộc tick và lưu
 * nguyên văn câu đồng ý. Thời điểm và IP do API ghi.
 */
export const createSellerRequestSchema = z.object({
  address: z.string().trim().min(5).max(200),
  phone: usPhoneSchema,
  contactConsent: z.boolean().refine((value) => value, 'Consent is required to be contacted'),
  /** Nguyên văn câu người dùng đã tick, lưu làm bằng chứng. */
  consentText: z.string().trim().min(1).max(1000),
  locale: appLocaleSchema.default('en'),
  turnstileToken: turnstileTokenSchema,
});
export type CreateSellerRequestInput = z.infer<typeof createSellerRequestSchema>;

/** Căn nhà đã đăng từ một yêu cầu bán. */
const saleHomeSchema = listingCardSchema.pick({
  id: true,
  addressLine: true,
  city: true,
  state: true,
  postalCode: true,
  priceUsd: true,
  status: true,
});
export type SaleHome = z.infer<typeof saleHomeSchema>;

const threadShape = {
  /** `null` khi chưa đăng, hoặc nhà đã gỡ. */
  home: saleHomeSchema.nullable(),
  /** Mới nhất trước, tối đa `LEAD_REPLIES`. */
  replies: z.array(leadReplySchema),
  replyCount: z.number(),
};

export const sellerRequestSchema = z.object({
  id: z.string(),
  address: z.string(),
  phone: z.string(),
  createdAt: z.string(),
  agent: assignedAgentSchema,
  /** Gửi lúc đăng nhập nên nhắn được trên web. Không thì chỉ gọi điện. */
  hasAccount: z.boolean(),
  /** Chủ nhà có việc mới mà chính người gọi chưa mở xem. */
  isUnread: z.boolean(),
  ...threadShape,
  ...followUpSchema.shape,
});

export type SellerRequest = z.infer<typeof sellerRequestSchema>;

/** `isTracked`: gửi lúc đăng nhập, nên theo dõi được ở trang nhà đang bán. */
export const sellerRequestCreatedResponseSchema = envelope(
  z.object({ id: z.string(), isTracked: z.boolean() }),
);
export const sellerRequestListResponseSchema = z.object({
  data: z.array(sellerRequestSchema),
  meta: cursorMetaSchema,
});

/** Phần hay đổi của một yêu cầu đang mở trên màn hình. */
export const sellerConversationSchema = sellerRequestSchema.pick({
  status: true,
  isUnread: true,
  home: true,
  replies: true,
  replyCount: true,
});
export type SellerConversation = z.infer<typeof sellerConversationSchema>;
export const sellerConversationResponseSchema = envelope(sellerConversationSchema);

/** Gắn căn nhà đã đăng vào yêu cầu, `null` là bỏ gắn. */
export const setSaleHomeSchema = z.object({ listingId: z.string().min(1).max(50).nullable() });
export type SetSaleHomeInput = z.infer<typeof setSaleHomeSchema>;
export const saleHomeResponseSchema = envelope(saleHomeSchema.nullable());

/** Yêu cầu bán của chính người xem. Trạng thái, ghi chú và ngày gọi lại là việc nội bộ của công ty. */
export const mySaleSchema = sellerRequestSchema
  .pick({ id: true, address: true, createdAt: true, home: true, replies: true, replyCount: true })
  .extend({
    /** `null` khi chưa ai nhận. */
    agentName: z.string().nullable(),
    brokerageName: z.string(),
  });
export type MySale = z.infer<typeof mySaleSchema>;
export const mySalePageSchema = z.object({ data: z.array(mySaleSchema), meta: cursorMetaSchema });
