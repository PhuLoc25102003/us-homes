import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  db: z.literal('up'),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

/** `xlsx` để mở bằng Excel ở mọi nước, `csv` để đưa sang phần mềm khác. */
export const fileFormatSchema = z.enum(['csv', 'xlsx']).default('csv');
export type FileFormat = z.infer<typeof fileFormatSchema>;

/** Mọi response thành công bọc dữ liệu trong `{ data }`; danh sách cursor thêm `meta`. */
export const envelope = <T extends z.ZodType>(data: T) => z.object({ data });
