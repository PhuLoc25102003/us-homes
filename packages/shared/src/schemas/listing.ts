import { z } from 'zod';
import { envelope } from './api';
import { cursorMetaSchema, cursorPaginationSchema } from './pagination';

export const PROPERTY_TYPES = [
  'single_family',
  'condo',
  'townhouse',
  'multi_family',
  'land',
  'manufactured',
] as const;
export const propertyTypeSchema = z.enum(PROPERTY_TYPES);
export type PropertyType = z.infer<typeof propertyTypeSchema>;

/** Listing đã bán hoặc gỡ vẫn giữ trang (SEO), không trả 404 hàng loạt. */
export const LISTING_STATUSES = ['active', 'pending', 'sold', 'off_market'] as const;
export const listingStatusSchema = z.enum(LISTING_STATUSES);
export type ListingStatus = z.infer<typeof listingStatusSchema>;

export const usStateSchema = z
  .string()
  .trim()
  .length(2)
  .regex(/^[A-Za-z]{2}$/)
  .transform((value) => value.toUpperCase());

export const zipSchema = z.string().regex(/^\d{5}$/, 'ZIP must be 5 digits');

/** Khung bản đồ: west,south,east,north (kinh độ trước, vĩ độ sau, như GeoJSON). */
export const bboxSchema = z
  .string()
  .transform((value) => value.split(',').map(Number))
  .pipe(
    z
      .tuple([
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
      ])
      .refine(([west, south, east, north]) => west < east && south < north, 'Invalid bbox'),
  );
export type Bbox = z.infer<typeof bboxSchema>;

export const LISTING_SORTS = ['newest', 'price_asc', 'price_desc'] as const;
export const listingSortSchema = z.enum(LISTING_SORTS);
export type ListingSort = z.infer<typeof listingSortSchema>;

/** Bộ lọc tìm nhà. Cùng schema cho query string của API và state trên URL của web (nuqs). */
export const listingFiltersSchema = z.object({
  state: usStateSchema.optional(),
  city: z.string().trim().min(1).max(100).optional(),
  zip: zipSchema.optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  beds: z.coerce.number().int().min(0).max(20).optional(),
  baths: z.coerce.number().min(0).max(20).optional(),
  type: propertyTypeSchema.optional(),
  status: listingStatusSchema.default('active'),
  sort: listingSortSchema.default('newest'),
});
export type ListingFilters = z.infer<typeof listingFiltersSchema>;

export const listingSearchSchema = listingFiltersSchema.extend(cursorPaginationSchema.shape);
export type ListingSearch = z.infer<typeof listingSearchSchema>;

export const listingMapQuerySchema = listingFiltersSchema
  .omit({ sort: true })
  .extend({ bbox: bboxSchema, limit: z.coerce.number().int().min(1).max(200).default(100) });
export type ListingMapQuery = z.infer<typeof listingMapQuerySchema>;

/** Dữ liệu card: không trả mô tả dài hay toàn bộ ảnh. */
export const listingCardSchema = z.object({
  id: z.string(),
  status: listingStatusSchema,
  type: propertyTypeSchema,
  priceUsd: z.number(),
  beds: z.number(),
  baths: z.number(),
  sqft: z.number().nullable(),
  addressLine: z.string(),
  city: z.string(),
  state: z.string(),
  postalCode: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  coverPhotoUrl: z.string().nullable(),
  listedAt: z.string(),
});
export type ListingCard = z.infer<typeof listingCardSchema>;

export const listingPhotoSchema = z.object({
  url: z.string(),
  alt: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
});
export type ListingPhoto = z.infer<typeof listingPhotoSchema>;

export const listingDetailSchema = listingCardSchema.extend({
  description: z.string(),
  lotSqft: z.number().nullable(),
  yearBuilt: z.number().nullable(),
  hoaMonthlyUsd: z.number().nullable(),
  propertyTaxYearlyUsd: z.number().nullable(),
  photos: z.array(listingPhotoSchema),
  /** Nguồn dữ liệu và môi giới niêm yết: quy định IDX của MLS bắt buộc hiển thị. */
  attribution: z.object({
    source: z.string(),
    listingBrokerage: z.string().nullable(),
    updatedAt: z.string(),
  }),
  agent: z.object({ id: z.string(), displayName: z.string() }).nullable(),
});
export type ListingDetail = z.infer<typeof listingDetailSchema>;

/** Nhà ở đầu trang chủ. `photos` chỉ có khi nhà đủ cặp ảnh ngày và đêm chụp cùng một góc. */
export const featuredHomeSchema = z.object({
  home: listingCardSchema,
  photos: z.object({ day: z.string(), night: z.string() }).nullable(),
});
export type FeaturedHome = z.infer<typeof featuredHomeSchema>;

/** Một thành phố đang có nhà bán. `photoUrl` là ảnh của nhà mới nhất ở đó. */
export const listingAreaSchema = z.object({
  city: z.string(),
  state: z.string(),
  count: z.number(),
  minPriceUsd: z.number(),
  photoUrl: z.string().nullable(),
});
export type ListingArea = z.infer<typeof listingAreaSchema>;

export const createListingSchema = z.object({
  type: propertyTypeSchema,
  priceUsd: z.number().int().min(1),
  beds: z.number().int().min(0).max(50),
  baths: z.number().min(0).max(50),
  sqft: z.number().int().min(1).optional(),
  lotSqft: z.number().int().min(1).optional(),
  yearBuilt: z.number().int().min(1600).max(2100).optional(),
  hoaMonthlyUsd: z.number().int().min(0).optional(),
  propertyTaxYearlyUsd: z.number().int().min(0).optional(),
  addressLine: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(100),
  state: usStateSchema,
  postalCode: zipSchema,
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  description: z.string().trim().max(5000).default(''),
});
export type CreateListingInput = z.infer<typeof createListingSchema>;

export const updateListingSchema = createListingSchema
  .partial()
  .extend({ status: listingStatusSchema.optional() })
  .refine((value) => Object.keys(value).length > 0, 'No changes');
export type UpdateListingInput = z.infer<typeof updateListingSchema>;

export const listingPageSchema = z.object({
  data: z.array(listingCardSchema),
  meta: cursorMetaSchema,
});
export type ListingPage = z.infer<typeof listingPageSchema>;
export const listingListResponseSchema = envelope(z.array(listingCardSchema));
export const listingDetailResponseSchema = envelope(listingDetailSchema);
/** `data` là `null` khi chưa có nhà nào đang bán. */
export const featuredHomeResponseSchema = envelope(featuredHomeSchema.nullable());
/** `meta.totalHomes` đếm mọi nhà đang bán, kể cả ở thành phố không có trong `data`. */
export const listingAreasResponseSchema = z.object({
  data: z.array(listingAreaSchema),
  meta: z.object({ totalHomes: z.number() }),
});
export const listingCreatedResponseSchema = envelope(z.object({ id: z.string() }));
