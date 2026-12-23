import { z } from 'zod';
import { envelope } from './api';
import { savedSearchSchema } from './saved-search';

/** Email báo giảm giá các nhà đã lưu: một công tắc cho mỗi người. */
export const priceEmailResponseSchema = envelope(
  z.object({ email: savedSearchSchema.shape.email }),
);
