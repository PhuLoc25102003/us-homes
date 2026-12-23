import { z } from 'zod';

/** Tag cache của trang công khai. API gửi tag khi dữ liệu đổi, web dựng lại trang dùng tag đó. */
export const revalidateSchema = z.object({
  tags: z.array(z.enum(['listings', 'agents', 'brokerage'])).min(1),
});
export type WebCacheTag = z.infer<typeof revalidateSchema>['tags'][number];
