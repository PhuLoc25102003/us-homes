import { z } from 'zod';
import { envelope } from './api';
import { oauthProviderSchema, roleSchema } from './auth';
import { homeOpinionSchema } from './home-set';
import { tourPartSchema } from './lead';
import { passkeySchema } from './passkey';
import { visitChecksSchema, visitSchema } from './saved-home';
import { savedSearchSchema } from './saved-search';

/**
 * Bản sao dữ liệu của chính người dùng. Yêu cầu bán nhà không có trong này: form đó không hỏi email
 * nên không biết là của ai.
 */
export const accountExportSchema = z.object({
  exportedAt: z.string(),
  account: z.object({
    id: z.string(),
    email: z.string(),
    displayName: z.string(),
    role: roleSchema,
    licenseNumber: z.string().nullable(),
    /** Ảnh từ Google, và có cho agent xem hay không. */
    image: z.string().nullable(),
    sharesPhoto: z.boolean(),
    createdAt: z.string(),
  }),
  agentProfile: z
    .object({ photoUrl: z.string().nullable(), bio: z.string(), isPublished: z.boolean() })
    .nullable(),
  linkedLogins: z.array(z.object({ provider: oauthProviderSchema, linkedAt: z.string() })),
  passkeys: z.array(passkeySchema.omit({ id: true })),
  sessions: z.array(
    z.object({
      ip: z.string().nullable(),
      userAgent: z.string().nullable(),
      expiresAt: z.string(),
    }),
  ),
  savedHomes: z.array(
    z.object({
      listingId: z.string(),
      addressLine: z.string(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string(),
      note: z.string(),
      rating: visitSchema.shape.rating,
      checks: visitChecksSchema,
      savedAt: z.string(),
    }),
  ),
  /**
   * Tin gửi agent bằng email này. Form không cần đăng nhập, có thể người khác gõ nhầm email, nên
   * không kèm tên, số điện thoại và IP của người gửi.
   */
  sentMessages: z.array(
    z.object({
      addressLine: z.string(),
      city: z.string(),
      state: z.string(),
      postalCode: z.string(),
      message: z.string(),
      tourDate: z.string().nullable(),
      tourPart: tourPartSchema.nullable(),
      sentAt: z.string(),
      /** Nhà agent chọn gửi cho, và câu trả lời. */
      pickedHomes: z.array(
        z.object({
          addressLine: z.string(),
          city: z.string(),
          state: z.string(),
          postalCode: z.string(),
          opinion: homeOpinionSchema,
        }),
      ),
    }),
  ),
  /** Yêu cầu bán nhà gửi lúc đăng nhập, và lời mình đã viết. */
  sellerRequests: z.array(
    z.object({
      address: z.string(),
      phone: z.string(),
      sentAt: z.string(),
      messages: z.array(z.object({ message: z.string(), sentAt: z.string() })),
    }),
  ),
  /** Ngôn ngữ của email báo giảm giá, `null` khi không nhận. */
  priceEmailLocale: z.string().nullable(),
  /** Lúc vào nhóm tìm nhà chung, `null` khi không ở nhóm nào. Tên người khác không nằm trong này. */
  searchGroupJoinedAt: z.string().nullable(),
  savedSearches: z.array(
    z.object({
      filters: savedSearchSchema.shape.filters,
      createdAt: z.string(),
      lastViewedAt: z.string(),
      emailLocale: z.string().nullable(),
    }),
  ),
});
export type AccountExport = z.infer<typeof accountExportSchema>;

export const accountExportResponseSchema = envelope(accountExportSchema);
