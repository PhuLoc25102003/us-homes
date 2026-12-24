import { z } from 'zod';
import { envelope } from './api';
import { listingCardSchema } from './listing';
import { cursorMetaSchema } from './pagination';

/** Nhiều hơn thì khách không xem hết. */
export const MAX_SET_HOMES = 10;
/** Link gửi khách chạy trong chừng này ngày. */
export const HOME_SET_DAYS = 60;

export const HOME_OPINIONS = ['liked', 'passed'] as const;
export const homeOpinionSchema = z.enum(HOME_OPINIONS).nullable();
/** `null` khi khách chưa trả lời. */
export type HomeOpinion = z.infer<typeof homeOpinionSchema>;

export const createHomeSetSchema = z.object({
  listingIds: z
    .array(z.string().min(1).max(100))
    .min(1)
    .max(MAX_SET_HOMES)
    .refine((ids) => new Set(ids).size === ids.length, 'Repeated home'),
  message: z.string().trim().max(500).default(''),
});
export type CreateHomeSetInput = z.infer<typeof createHomeSetSchema>;

export const homeSetTokenSchema = z.object({ token: z.string().min(1).max(100) });
export type HomeSetTokenInput = z.infer<typeof homeSetTokenSchema>;
/** Mã chỉ hiện một lần này. `emailed`: web đã gửi mail kèm link cho khách. */
export const homeSetCreatedResponseSchema = envelope(
  homeSetTokenSchema.extend({ emailed: z.boolean() }),
);

/** Bản cho nhân viên: khách đã mở chưa, thích căn nào. */
export const homeSetSchema = z.object({
  id: z.string(),
  /** Nằm trong cuộc trò chuyện này. */
  leadId: z.string(),
  message: z.string(),
  createdAt: z.string(),
  openedAt: z.string().nullable(),
  homes: z.array(listingCardSchema.extend({ opinion: homeOpinionSchema, isRemoved: z.boolean() })),
});
export type HomeSet = z.infer<typeof homeSetSchema>;
export const homeSetPageSchema = z.object({
  data: z.array(homeSetSchema),
  meta: cursorMetaSchema,
});

/** Bản cho khách. Ai có link cũng xem được, nên không có tên hay cách liên hệ của khách. */
export const homeOfferSchema = z.object({
  agentName: z.string().nullable(),
  message: z.string(),
  /** Nhà đã gỡ thì không có ở đây. */
  homes: z.array(listingCardSchema.extend({ opinion: homeOpinionSchema })),
});
export type HomeOffer = z.infer<typeof homeOfferSchema>;
export const homeOfferResponseSchema = envelope(homeOfferSchema);

export const homeOpinionInputSchema = homeSetTokenSchema.extend({
  listingId: z.string().min(1).max(100),
  opinion: homeOpinionSchema,
});
export type HomeOpinionInput = z.infer<typeof homeOpinionInputSchema>;

/** Nhà agent gửi, trong trang tin nhắn của khách đã đăng nhập. */
export const receivedHomesSchema = z.object({
  id: z.string(),
  message: z.string(),
  createdAt: z.string(),
  homes: homeOfferSchema.shape.homes,
});
export type ReceivedHomes = z.infer<typeof receivedHomesSchema>;
export const receivedHomesPageSchema = z.object({
  data: z.array(receivedHomesSchema),
  meta: cursorMetaSchema,
});

export const receivedOpinionSchema = homeOpinionInputSchema.omit({ token: true });
export type ReceivedOpinionInput = z.infer<typeof receivedOpinionSchema>;
