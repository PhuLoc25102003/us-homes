import { z } from 'zod';

/** Số bản ghi tối đa mỗi lần gọi, để API công khai không bị cào hàng loạt. */
export const MAX_LIMIT = 50;

/**
 * Phân trang theo cursor cho danh sách lớn và liên tục đổi (listing): offset chậm dần và lệch
 * khi có dữ liệu mới. `meta.nextCursor` là `null` khi hết.
 */
export const cursorPaginationSchema = z.object({
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(24),
});
export type CursorPagination = z.infer<typeof cursorPaginationSchema>;

export const cursorMetaSchema = z.object({
  nextCursor: z.string().nullable(),
  limit: z.number(),
});
export type CursorMeta = z.infer<typeof cursorMetaSchema>;

/**
 * Phân trang theo số trang, chỉ cho danh sách trong khu quản lý: cần biết tổng số và nhảy tới một
 * trang. Trang vượt quá trang cuối thì API trả trang cuối, `meta.page` là trang thật.
 */
export const pagePaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(20),
});
export type PagePagination = z.infer<typeof pagePaginationSchema>;

export const pageMetaSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
});
export type PageMeta = z.infer<typeof pageMetaSchema>;
