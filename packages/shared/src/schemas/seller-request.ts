import { z } from 'zod';
import { assignedAgentSchema } from './agent';
import { envelope } from './api';
import { turnstileTokenSchema } from './bot-check';
import { followUpSchema, usPhoneSchema } from './lead';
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
  turnstileToken: turnstileTokenSchema,
});
export type CreateSellerRequestInput = z.infer<typeof createSellerRequestSchema>;

export const sellerRequestSchema = z.object({
  id: z.string(),
  address: z.string(),
  phone: z.string(),
  createdAt: z.string(),
  agent: assignedAgentSchema,
  ...followUpSchema.shape,
});

export type SellerRequest = z.infer<typeof sellerRequestSchema>;

export const sellerRequestCreatedResponseSchema = envelope(z.object({ id: z.string() }));
export const sellerRequestListResponseSchema = z.object({
  data: z.array(sellerRequestSchema),
  meta: cursorMetaSchema,
});
