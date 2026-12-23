import { z } from 'zod';
import { envelope } from './api';

/** Tên cột trong file CSV, dùng cho cả file tải về lẫn file đưa lên. Không dịch, để file nào cũng đọc lại được. */
export const LISTING_CSV_COLUMNS = {
  addressLine: 'Address',
  city: 'City',
  state: 'State',
  postalCode: 'ZIP',
  priceUsd: 'Price',
  type: 'Type',
  status: 'Status',
  beds: 'Bedrooms',
  baths: 'Bathrooms',
  sqft: 'Living area (sqft)',
  lotSqft: 'Lot size (sqft)',
  yearBuilt: 'Year built',
  hoaMonthlyUsd: 'HOA per month',
  propertyTaxYearlyUsd: 'Property tax per year',
  description: 'Description',
  latitude: 'Latitude',
  longitude: 'Longitude',
} as const;
export type ListingCsvField = keyof typeof LISTING_CSV_COLUMNS;
export const LISTING_CSV_FIELDS = Object.keys(LISTING_CSV_COLUMNS) as [
  ListingCsvField,
  ...ListingCsvField[],
];

export const MAX_CSV_HOMES = 500;
/** Đủ cho 500 nhà có mô tả vừa phải, dưới giới hạn 1 MB của một request. */
export const MAX_CSV_CHARS = 700_000;

/**
 * Không gửi `start` thì chỉ kiểm tra. Gửi `start` thì thêm một nhóm nhà từ vị trí đó, rồi gọi tiếp với
 * `next`: tìm địa chỉ trên bản đồ mất thời gian, làm hết trong một request sẽ bị ngắt giữa chừng.
 */
export const importListingsSchema = z.object({
  csv: z.string().min(1).max(MAX_CSV_CHARS),
  /** Người đứng tên, mặc định là người gửi. */
  agentId: z.string().min(1).max(100).optional(),
  start: z.number().int().min(0).max(MAX_CSV_HOMES).optional(),
});
export type ImportListingsInput = z.infer<typeof importListingsSchema>;

/** `duplicate`: công ty đã có nhà này. `location`: không tìm ra địa chỉ trên bản đồ. */
const csvProblemSchema = z.enum([...LISTING_CSV_FIELDS, 'duplicate', 'location']);
export type CsvProblem = z.infer<typeof csvProblemSchema>;

export const importResultSchema = z.object({
  /** Số nhà trong file. */
  total: z.number(),
  created: z.number(),
  skipped: z.array(
    z.object({
      /** Số dòng khi mở bằng Excel, dòng tên cột là 1. */
      row: z.number(),
      address: z.string(),
      problems: z.array(csvProblemSchema),
    }),
  ),
  /** Vị trí của nhóm kế tiếp, `null` khi hết hoặc khi chỉ kiểm tra. */
  next: z.number().nullable(),
});
export type ImportResult = z.infer<typeof importResultSchema>;
export const importResultResponseSchema = envelope(importResultSchema);
