import { z } from 'zod';
import { envelope } from './api';
import { oauthProviderSchema, roleSchema } from './auth';
import { savedSearchSchema } from './saved-search';

/**
 * Bản sao dữ liệu của chính người dùng. Không có tin nhắn gửi qua form công khai: form không cần
 * đăng nhập nên người gửi có thể đã nhập email của người khác.
 */
export const accountExportSchema = z.object({
  exportedAt: z.string(),
  account: z.object({
    id: z.string(),
    email: z.string(),
    displayName: z.string(),
    role: roleSchema,
    licenseNumber: z.string().nullable(),
    createdAt: z.string(),
  }),
  agentProfile: z
    .object({ photoUrl: z.string().nullable(), bio: z.string(), isPublished: z.boolean() })
    .nullable(),
  linkedLogins: z.array(z.object({ provider: oauthProviderSchema, linkedAt: z.string() })),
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
      savedAt: z.string(),
    }),
  ),
  savedSearches: z.array(
    z.object({
      filters: savedSearchSchema.shape.filters,
      createdAt: z.string(),
      lastViewedAt: z.string(),
    }),
  ),
});
export type AccountExport = z.infer<typeof accountExportSchema>;

export const accountExportResponseSchema = envelope(accountExportSchema);
