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
