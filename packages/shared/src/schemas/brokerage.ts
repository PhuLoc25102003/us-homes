import { z } from 'zod';
import { envelope } from './api';

/** Công ty môi giới đứng tên trang web. Quảng cáo nhà đất phải ghi tên và số giấy phép. */
export const brokerageSchema = z.object({
  name: z.string(),
  licenseNumber: z.string().nullable(),
  licenseState: z.string().nullable(),
});
export type Brokerage = z.infer<typeof brokerageSchema>;

/** `null` khi chưa xác định được công ty của trang. */
export const siteBrokerageResponseSchema = envelope(brokerageSchema.nullable());

/** Mọi công ty, để ADMIN chọn khi đổi công ty của một người. */
export const brokerageOptionsResponseSchema = envelope(
  z.array(z.object({ id: z.string(), name: z.string() })),
);
