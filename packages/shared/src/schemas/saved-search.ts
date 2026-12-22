import { z } from 'zod';
import { envelope } from './api';
import { appLocaleSchema } from './auth';
import { listingFiltersSchema, MAX_INT } from './listing';

const price = z.coerce.number().int().min(0).max(MAX_INT).optional();

/** Bộ lọc lưu lại được: luôn tìm nhà đang bán, không nhớ thứ tự sắp xếp. */
export const savedSearchFiltersSchema = listingFiltersSchema
  .omit({ status: true, sort: true })
  .extend({ minPrice: price, maxPrice: price });
export type SavedSearchFilters = z.infer<typeof savedSearchFiltersSchema>;

export const createSavedSearchSchema = z.object({
  filters: savedSearchFiltersSchema.refine(
    (filters) => Object.keys(filters).length > 0,
    'Choose at least one filter',
  ),
});
export type CreateSavedSearchInput = z.infer<typeof createSavedSearchSchema>;

export const savedSearchSchema = z.object({
  id: z.string(),
  // Response không cần bước chuyển chữ hoa của request, để OpenAPI ra đúng kiểu chuỗi.
  filters: savedSearchFiltersSchema.extend({ state: z.string().optional() }),
  /** Số nhà đang bán đăng sau lần xem cuối. */
  newCount: z.number(),
  /** `unavailable` khi server chưa đủ cấu hình để gửi email báo nhà mới. */
  email: z.enum(['on', 'off', 'unavailable']),
});
export type SavedSearch = z.infer<typeof savedSearchSchema>;

/** `locale` là ngôn ngữ của email. */
export const searchEmailSchema = z.object({
  isOn: z.boolean(),
  locale: appLocaleSchema.default('en'),
});
export type SearchEmailInput = z.infer<typeof searchEmailSchema>;

/** Mã trong link huỷ nhận của email. */
export const unsubscribeSchema = z.object({ token: z.string().min(1).max(1000) });
export type UnsubscribeInput = z.infer<typeof unsubscribeSchema>;

export const savedSearchListResponseSchema = envelope(z.array(savedSearchSchema));
export const savedSearchCreatedResponseSchema = envelope(z.object({ id: z.string() }));
