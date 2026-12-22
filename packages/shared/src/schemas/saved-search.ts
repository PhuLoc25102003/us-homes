import { z } from 'zod';
import { envelope } from './api';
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
});
export type SavedSearch = z.infer<typeof savedSearchSchema>;

export const savedSearchListResponseSchema = envelope(z.array(savedSearchSchema));
export const savedSearchCreatedResponseSchema = envelope(z.object({ id: z.string() }));
