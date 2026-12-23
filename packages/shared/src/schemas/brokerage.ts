import { z } from 'zod';
import { envelope } from './api';
import { usStateSchema } from './listing';
import { pageMetaSchema, pagePaginationSchema } from './pagination';

/** Công ty môi giới đứng tên trang web. Quảng cáo nhà đất phải ghi tên và số giấy phép. */
export const brokerageSchema = z.object({
  name: z.string(),
  licenseNumber: z.string().nullable(),
  licenseState: z.string().nullable(),
});
export type Brokerage = z.infer<typeof brokerageSchema>;

export const brokerageResponseSchema = envelope(brokerageSchema);

/** Số giấy phép và bang cấp đi cùng nhau, vì footer ghi cả hai. Để trống cả hai là chưa có. */
export const updateBrokerageSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    licenseNumber: z.string().trim().max(50),
    licenseState: z.union([z.literal(''), usStateSchema]),
  })
  .refine(({ licenseNumber, licenseState }) => !licenseState || licenseNumber !== '', {
    path: ['licenseNumber'],
    message: 'Add the license number too',
  })
  .refine(({ licenseNumber, licenseState }) => !licenseNumber || licenseState !== '', {
    path: ['licenseState'],
    message: 'Add the state that issued the license',
  });
export type UpdateBrokerageInput = z.infer<typeof updateBrokerageSchema>;

/** `null` khi chưa xác định được công ty của trang. */
export const siteBrokerageResponseSchema = envelope(brokerageSchema.nullable());

/** Mọi công ty, để ADMIN chọn khi đổi công ty của một người. */
export const brokerageOptionsResponseSchema = envelope(
  z.array(z.object({ id: z.string(), name: z.string() })),
);

export const brokerageSizeQuerySchema = pagePaginationSchema.extend({
  text: z.string().trim().max(100).default(''),
});
export type BrokerageSizeQuery = z.infer<typeof brokerageSizeQuerySchema>;

/** Quy mô một công ty, cho ADMIN. `homesForSale` không gồm nhà từ MLS. */
export const brokerageSizeSchema = z.object({
  id: z.string(),
  name: z.string(),
  staff: z.number(),
  homesForSale: z.number(),
});
export type BrokerageSize = z.infer<typeof brokerageSizeSchema>;
export const brokerageSizePageSchema = z.object({
  data: z.array(brokerageSizeSchema),
  meta: pageMetaSchema,
});
