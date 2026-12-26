import { z } from 'zod';
import { assignedAgentSchema } from './agent';
import { envelope, fileFormatSchema } from './api';
import {
  featureListSchema,
  homeFeatureSchema,
  homeFeaturesSchema,
  homeRoomSchema,
  homeRoomsSchema,
} from './home-features';
import { openHouseSchema } from './open-house';
import {
  cursorMetaSchema,
  cursorPaginationSchema,
  MAX_LIMIT,
  pageMetaSchema,
  pagePaginationSchema,
} from './pagination';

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
/** Nhà do mình giữ: agent tự nhập, hoặc dữ liệu mẫu. Nguồn khác là bản sao từ MLS. */
export const OWN_LISTING_SOURCES = ['manual', 'demo'];

/** Nhà từ MLS chỉ sửa được ở MLS: sửa trên web thì lần đồng bộ sau ghi đè. */
export const isImportedListing = (source: string) => !OWN_LISTING_SOURCES.includes(source);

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

/** Trần cho số tiền và diện tích, thấp hơn giới hạn cột `Int` của database. */
export const MAX_INT = 1_000_000_000;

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
  /** Tiền trả mỗi tháng nhiều nhất, tính như `estimateHomeCost`. */
  maxMonthly: z.coerce.number().int().min(1).max(MAX_INT).optional(),
  /** Tiền trả trước, chỉ dùng cùng `maxMonthly`. Bỏ trống thì tính 20% giá nhà. */
  downUsd: z.coerce.number().int().min(0).max(MAX_INT).optional(),
  beds: z.coerce.number().int().min(0).max(20).optional(),
  baths: z.coerce.number().min(0).max(20).optional(),
  type: propertyTypeSchema.optional(),
  /** Nhà không ghi diện tích thì bị loại. */
  minSqft: z.coerce.number().int().min(1).max(MAX_INT).optional(),
  /** Nhà không ghi năm xây thì bị loại. */
  minYear: z.coerce.number().int().min(1600).max(2100).optional(),
  /** Mỗi tháng. Nhà không ghi HOA coi như không có HOA. */
  maxHoa: z.coerce.number().int().min(0).max(MAX_INT).optional(),
  /** Số xe trong garage. Nhà không ghi garage thì bị loại. */
  minGarage: z.coerce.number().int().min(1).max(50).optional(),
  /** Nhà không ghi số tầng thì bị loại. */
  maxStories: z.coerce.number().int().min(1).max(100).optional(),
  /** Phải có đủ mọi đặc điểm: `pool,ev_charger`. */
  features: featureListSchema.optional(),
  /** Tìm trong mô tả, không phân biệt hoa thường. PostgreSQL không nhận ký tự NUL. */
  keyword: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .refine((text) => !text.includes('\0'), 'Invalid keyword')
    .optional(),
  /** Có buổi mở cửa cuối tuần này, tính theo múi giờ của căn nhà. */
  openHouse: z.enum(['weekend']).optional(),
  status: listingStatusSchema.default('active'),
  sort: listingSortSchema.default('newest'),
});
export type ListingFilters = z.infer<typeof listingFiltersSchema>;

/** Mỗi điều kiện khách thấy trên màn hình, và các trường của nó. */
export const FILTER_FIELDS = {
  place: ['state', 'city', 'zip'],
  price: ['minPrice', 'maxPrice'],
  monthly: ['maxMonthly', 'downUsd'],
  beds: ['beds'],
  baths: ['baths'],
  type: ['type'],
  sqft: ['minSqft'],
  year: ['minYear'],
  hoa: ['maxHoa'],
  garage: ['minGarage'],
  stories: ['maxStories'],
  features: ['features'],
  keyword: ['keyword'],
  openHouse: ['openHouse'],
} as const satisfies Record<string, readonly (keyof ListingFilters)[]>;
export type FilterName = keyof typeof FILTER_FIELDS;
export const FILTER_NAMES = Object.keys(FILTER_FIELDS) as FilterName[];

export const listingSearchSchema = listingFiltersSchema.extend({
  ...cursorPaginationSchema.shape,
  /** Nhà của một agent, cho trang của agent. Không phải điều kiện khách chọn được. */
  agentId: z.string().max(64).optional(),
});
export type ListingSearch = z.infer<typeof listingSearchSchema>;

export const listingMapQuerySchema = listingFiltersSchema
  .omit({ sort: true })
  .extend({ bbox: bboxSchema, limit: z.coerce.number().int().min(1).max(200).default(100) });
export type ListingMapQuery = z.infer<typeof listingMapQuerySchema>;

/** Tìm không ra nhà thì hỏi bỏ điều kiện nào sẽ có. `bbox` thuộc điều kiện nơi chốn. */
export const listingRelaxQuerySchema = listingFiltersSchema
  .omit({ sort: true })
  .extend({ bbox: bboxSchema.optional() });
export type ListingRelaxQuery = z.infer<typeof listingRelaxQuerySchema>;

/** Nơi cần vẽ ranh giới. Thành phố phải kèm bang vì nhiều bang có thành phố trùng tên. */
export const listingBoundaryQuerySchema = listingFiltersSchema.pick({
  state: true,
  city: true,
  zip: true,
});
export type ListingBoundaryQuery = z.infer<typeof listingBoundaryQuerySchema>;

/** Toạ độ như `MultiPolygon` của GeoJSON: nhiều mảnh, mỗi mảnh nhiều vòng, mỗi điểm `[kinh độ, vĩ độ]`. */
export const multiPolygonSchema = z.array(z.array(z.array(z.array(z.number()))));
export type MultiPolygonCoordinates = z.infer<typeof multiPolygonSchema>;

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
  hoaMonthlyUsd: z.number().nullable().default(null),
  propertyTaxYearlyUsd: z.number().nullable().default(null),
  coverPhotoUrl: z.string().nullable(),
  /** Vài ảnh đầu, ảnh bìa đứng trước, để lướt ngay trên thẻ. */
  photoUrls: z.array(z.string()).default([]),
  listedAt: z.string(),
  /** Số tiền đã giảm so với giá 14 ngày trước, `null` khi không giảm hoặc nhà không còn bán. */
  priceCutUsd: z.number().nullable().default(null),
  /** Buổi mở cửa gần nhất chưa kết thúc. */
  nextOpenHouse: openHouseSchema.nullable().default(null),
});
export type ListingCard = z.infer<typeof listingCardSchema>;

export const listingPhotoSchema = z.object({
  url: z.string(),
  alt: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
});
export type ListingPhoto = z.infer<typeof listingPhotoSchema>;

/** Một lần đăng, đổi giá hoặc đổi trạng thái. */
export const priceEventSchema = z.object({
  at: z.string(),
  priceUsd: z.number(),
  /** Âm là giảm, `0` là chỉ đổi trạng thái, `null` là lúc đăng. */
  changeUsd: z.number().nullable(),
  /** Trạng thái mới, `null` khi lần này không đổi trạng thái. */
  status: listingStatusSchema.nullable(),
});
export type PriceEvent = z.infer<typeof priceEventSchema>;

export const listingDetailSchema = listingCardSchema.extend({
  description: z.string(),
  lotSqft: z.number().nullable(),
  yearBuilt: z.number().nullable(),
  /** Số tầng trong căn nhà. */
  stories: z.number().nullable().default(null),
  /** Số xe đậu được trong garage. */
  garageSpaces: z.number().nullable().default(null),
  /** Năm sửa lớn gần nhất. */
  renovatedYear: z.number().nullable().default(null),
  /** Năm thay mái. */
  roofYear: z.number().nullable().default(null),
  features: z.array(homeFeatureSchema).default([]),
  rooms: z.array(homeRoomSchema).default([]),
  photos: z.array(listingPhotoSchema),
  /** Mới nhất trước. */
  priceHistory: z.array(priceEventSchema).default([]),
  /** Nguồn dữ liệu và môi giới niêm yết: quy định IDX của MLS bắt buộc hiển thị. */
  attribution: z.object({
    source: z.string(),
    listingBrokerage: z.string().nullable(),
    updatedAt: z.string(),
  }),
  /** Gần nhất trước. */
  openHouses: z.array(openHouseSchema).default([]),
  /** `null` khi agent chưa đăng hồ sơ: người chưa đồng ý thì không nêu tên. */
  agent: z
    .object({
      id: z.string(),
      displayName: z.string(),
      photoUrl: z.string().nullable().default(null),
      licenseNumber: z.string().nullable().default(null),
    })
    .nullable(),
});
export type ListingDetail = z.infer<typeof listingDetailSchema>;

/** Một thành phố đang có nhà bán. */
/** Một thành phố đang có nhà bán. `photoUrl` là ảnh của nhà mới nhất ở đó. */
export const listingAreaSchema = z.object({
  city: z.string(),
  state: z.string(),
  count: z.number(),
  minPriceUsd: z.number(),
  photoUrl: z.string().nullable(),
  /** Trung bình của các căn, làm tròn tới độ: đủ để biết múi giờ. */
  longitude: z.number(),
});
export type ListingArea = z.infer<typeof listingAreaSchema>;

/**
 * Tên thật của thành phố trên URL (`st-louis` là `St. Louis`) và các ZIP đang có nhà bán, nhiều nhà
 * xếp trước. `null` khi chưa từng có nhà ở đó.
 */
export const areaNameSchema = z
  .object({
    city: z.string(),
    state: z.string(),
    zips: z.array(z.object({ zip: z.string(), count: z.number() })),
  })
  .nullable();

/** Trang khu vực chỉ được lập chỉ mục khi đủ nhà, tránh trang mỏng (thin content). */
export const MIN_LISTINGS_TO_INDEX = 3;

export const listingSitemapQuerySchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000).default(0),
});
export type ListingSitemapQuery = z.infer<typeof listingSitemapQuerySchema>;

/** Bán kính tìm nhà gần khách, tính bằng dặm. Bậc đầu ít nhà quá thì nới dần. */
export const NEARBY_RADII_MILES = [10, 25, 50, 100, 250] as const;

/** Hai số lẻ là khoảng 1 km: đủ để tìm nhà gần, không đủ để biết khách ở nhà nào. */
const roughDegrees = (limit: number) =>
  z
    .number()
    .min(-limit)
    .max(limit)
    .transform((degrees) => Math.round(degrees * 100) / 100);

/** Vị trí đã làm tròn. Web làm tròn trước khi gửi, API làm tròn lại để không bao giờ dùng số chính xác. */
export const roughPointSchema = z.object({
  latitude: roughDegrees(90),
  longitude: roughDegrees(180),
});
export type RoughPoint = z.infer<typeof roughPointSchema>;

/** Nơi khách gõ thay cho vị trí. Cả một bang thì quá rộng để gọi là gần. */
export const nearbyPlaceSchema = listingFiltersSchema
  .pick({ state: true, city: true, zip: true })
  .refine(({ city, zip }) => Boolean(city ?? zip), 'Send a city or a ZIP code');
export type NearbyPlace = z.infer<typeof nearbyPlaceSchema>;

export const nearbyHomesSchema = z.object({
  near: z.union([roughPointSchema, nearbyPlaceSchema]),
});
export type NearbyHomesInput = z.infer<typeof nearbyHomesSchema>;

export const nearbyHomeSchema = listingCardSchema.extend({ distanceMiles: z.number() });
export type NearbyHome = z.infer<typeof nearbyHomeSchema>;

export const nearbyHomesResponseSchema = z.object({
  /** Gần nhất trước. */
  data: z.array(nearbyHomeSchema),
  meta: z.object({
    /** `false` khi không biết nơi khách gõ nằm ở đâu. */
    isPlaceFound: z.boolean(),
    /** Bán kính đã dùng, là một trong `NEARBY_RADII_MILES`. */
    radiusMiles: z.number(),
  }),
});
export type NearbyHomes = z.infer<typeof nearbyHomesResponseSchema>;

const wholeNumber = (min: number) => z.number().int().min(min).max(MAX_INT);

const year = z.number().int().min(1600).max(2100);

const listingFieldsSchema = z.object({
  status: listingStatusSchema.optional(),
  type: propertyTypeSchema,
  priceUsd: wholeNumber(1),
  beds: z.number().int().min(0).max(50),
  baths: z.number().min(0).max(50),
  sqft: wholeNumber(1).optional(),
  lotSqft: wholeNumber(1).optional(),
  yearBuilt: year.optional(),
  stories: z.number().int().min(1).max(100).optional(),
  garageSpaces: z.number().int().min(0).max(50).optional(),
  renovatedYear: year.optional(),
  roofYear: year.optional(),
  features: homeFeaturesSchema.optional(),
  rooms: homeRoomsSchema.optional(),
  hoaMonthlyUsd: wholeNumber(0).optional(),
  propertyTaxYearlyUsd: wholeNumber(0).optional(),
  addressLine: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(100),
  state: usStateSchema,
  postalCode: zipSchema,
  /** Không gửi thì API tự tìm theo địa chỉ. Gửi thì phải đủ cả hai. */
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  description: z.string().trim().max(5000),
});

const hasWholePoint = (value: { latitude?: number; longitude?: number }) =>
  (value.latitude === undefined) === (value.longitude === undefined);
const POINT_ERROR = { path: ['longitude'], message: 'Send both latitude and longitude' };

export const createListingSchema = listingFieldsSchema
  .extend({
    description: listingFieldsSchema.shape.description.default(''),
    /** Người đứng tên nhà, mặc định là người gửi. ADMIN không đứng tên nhà nên phải chọn. */
    agentId: z.string().min(1).max(100).optional(),
  })
  .refine(hasWholePoint, POINT_ERROR);
export type CreateListingInput = z.infer<typeof createListingSchema>;
/** Giá trị trong form trước khi kiểm tra và chuẩn hoá. */
export type CreateListingFields = z.input<typeof createListingSchema>;

/**
 * Trường không gửi thì giữ nguyên, trường không bắt buộc gửi `null` thì xoá. Dựng từ bản không có
 * `default`: `partial()` vẫn điền giá trị mặc định, tức đổi giá sẽ xoá luôn mô tả.
 */
export const updateListingSchema = listingFieldsSchema
  .partial()
  .extend({
    sqft: wholeNumber(1).nullish(),
    lotSqft: wholeNumber(1).nullish(),
    yearBuilt: year.nullish(),
    stories: listingFieldsSchema.shape.stories.nullable(),
    garageSpaces: listingFieldsSchema.shape.garageSpaces.nullable(),
    renovatedYear: year.nullish(),
    roofYear: year.nullish(),
    hoaMonthlyUsd: wholeNumber(0).nullish(),
    propertyTaxYearlyUsd: wholeNumber(0).nullish(),
  })
  .refine((value) => Object.keys(value).length > 0, 'No changes')
  .refine(hasWholePoint, POINT_ERROR);
export type UpdateListingInput = z.infer<typeof updateListingSchema>;

/** Bản cho trang sửa nhà: có người phụ trách kể cả khi họ chưa đăng hồ sơ. */
export const managedListingDetailSchema = listingDetailSchema.extend({
  brokerageId: z.string().nullable(),
  assignedAgent: assignedAgentSchema,
});
export type ManagedListingDetail = z.infer<typeof managedListingDetailSchema>;
export const managedListingDetailResponseSchema = envelope(managedListingDetailSchema);

export const MANAGED_SORTS = ['newest', 'priceHigh', 'priceLow', 'messages', 'saves'] as const;
export type ManagedSort = (typeof MANAGED_SORTS)[number];

/** Nhà đã gỡ đứng riêng, vì khôi phục được nhưng không còn là một trạng thái bán. */
export const MANAGED_STATUSES = [...LISTING_STATUSES, 'removed'] as const;
const managedStatusSchema = z.enum(MANAGED_STATUSES);

/** Nhà đang rao mà cần sửa: chưa có ảnh, thiếu thông tin, hoặc lâu không ai hỏi. */
export const HOME_NEEDS = ['photos', 'details', 'quiet'] as const;
export type HomeNeed = (typeof HOME_NEEDS)[number];
/** Đăng quá số ngày này mà trong chừng đó ngày không có tin nào thì coi là lâu không ai hỏi. */
export const QUIET_DAYS = 30;

/** Danh sách nhà trong trang quản lý: mọi trạng thái. Không chọn thì không gồm nhà đã gỡ. */
export const managedListingQuerySchema = pagePaginationSchema.extend({
  /** Một phần địa chỉ, thành phố, bang hay ZIP. Nhiều từ thì phải khớp hết. */
  text: z.string().trim().max(100).default(''),
  status: managedStatusSchema.optional(),
  /** Chỉ nhà do người này đứng tên, hoặc `NOBODY`. */
  agentId: z.string().min(1).max(100).optional(),
  needs: z.enum(HOME_NEEDS).optional(),
  sort: z.enum(MANAGED_SORTS).default('newest'),
});
export type ManagedListingQuery = z.infer<typeof managedListingQuerySchema>;

/** File tải về lấy đúng những nhà đang lọc, không chia trang. */
export const listingExportQuerySchema = managedListingQuerySchema
  .omit({ page: true, limit: true })
  .extend({ format: fileFormatSchema });
export type ListingExportQuery = z.infer<typeof listingExportQuerySchema>;

const bulkIdsSchema = z
  .array(z.string().min(1).max(64))
  .min(1)
  .max(MAX_LIMIT)
  .refine((ids) => new Set(ids).size === ids.length, 'Repeated id');

/** Một việc làm cho nhiều nhà. Có một nhà không được phép thì không nhà nào đổi. */
export const bulkListingsSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('status'), ids: bulkIdsSchema, status: listingStatusSchema }),
  z.object({
    action: z.literal('agent'),
    ids: bulkIdsSchema,
    agentId: z.string().min(1).max(100),
  }),
  z.object({ action: z.literal('remove'), ids: bulkIdsSchema }),
]);
export type BulkListingsInput = z.infer<typeof bulkListingsSchema>;

export const managedListingSchema = listingCardSchema.extend({
  agentName: z.string().nullable(),
  /** Agent thấy nhà của cả công ty nhưng chỉ sửa được nhà của mình. */
  canEdit: z.boolean(),
  /** Số người đang lưu nhà, không cho biết là ai. Agent xem nhà của đồng nghiệp thì hai số này là `null`. */
  savedCount: z.number().nullable(),
  leadCount: z.number().nullable(),
  /** Lúc gỡ. `null` là nhà còn trong danh sách. */
  removedAt: z.string().nullable(),
});
export type ManagedListing = z.infer<typeof managedListingSchema>;
export const managedListingPageSchema = z.object({
  data: z.array(managedListingSchema),
  meta: pageMetaSchema.extend({
    /** Số nhà ở từng trạng thái, tính cả các điều kiện khác. */
    statusCounts: z.record(managedStatusSchema, z.number()),
  }),
});

/** Mỗi ảnh tải lên, và số ảnh tối đa của một căn nhà. */
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_LISTING_PHOTOS = 40;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Trang chủ đổi giữa ảnh `day` và ảnh `night` của cùng một căn nhà. */
const PHOTO_LIGHTS = ['day', 'night'] as const;
const photoLightSchema = z.enum(PHOTO_LIGHTS).nullable();
export type PhotoLight = z.infer<typeof photoLightSchema>;

/** Ảnh trong trang sửa nhà. Ảnh đầu danh sách là ảnh bìa. */
export const managedPhotoSchema = listingPhotoSchema.extend({
  id: z.string(),
  light: photoLightSchema,
});
export type ManagedPhoto = z.infer<typeof managedPhotoSchema>;
export const managedPhotoResponseSchema = envelope(managedPhotoSchema);
/** `canUpload` là `false` khi máy chủ chưa có kho ảnh. */
export const photoUploadResponseSchema = envelope(z.object({ canUpload: z.boolean() }));
export const managedPhotosResponseSchema = envelope(
  z.object({ canUpload: z.boolean(), photos: z.array(managedPhotoSchema) }),
);

/** Danh sách theo thứ tự mới. Ảnh không có trong danh sách thì đứng sau, giữ thứ tự cũ. */
export const updateListingPhotosSchema = z.object({
  photos: z
    .array(
      z.object({
        id: z.string().max(64),
        alt: z.string().trim().max(200),
        light: photoLightSchema,
      }),
    )
    .min(1)
    .max(MAX_LISTING_PHOTOS)
    .refine((photos) => new Set(photos.map(({ id }) => id)).size === photos.length, 'Repeated id'),
});
export type UpdateListingPhotosInput = z.infer<typeof updateListingPhotosSchema>;

export const listingPageSchema = z.object({
  data: z.array(listingCardSchema),
  meta: cursorMetaSchema,
});
export type ListingPage = z.infer<typeof listingPageSchema>;
export const listingListResponseSchema = envelope(z.array(listingCardSchema));
/** Bỏ riêng `filter` thì có `count` nhà. Nhiều nhà trước, không có dòng nào bằng 0. */
export const listingCountResponseSchema = envelope(z.object({ count: z.number() }));
/** `null` khi không có ranh giới cho nơi đó. */
export const listingBoundaryResponseSchema = envelope(
  z.object({ areas: multiPolygonSchema }).nullable(),
);
export const listingRelaxResponseSchema = envelope(
  z.array(z.object({ filter: z.enum(FILTER_NAMES), count: z.number() })),
);
export type RelaxedFilter = z.infer<typeof listingRelaxResponseSchema>['data'][number];
export const listingDetailResponseSchema = envelope(listingDetailSchema);
/** `data` là `null` khi chưa có nhà nào đang bán. */
/** `meta` đếm mọi nhà và mọi thành phố đang bán, kể cả thành phố không có trong `data`. */
export const listingAreasResponseSchema = z.object({
  data: z.array(listingAreaSchema),
  meta: z.object({ totalHomes: z.number(), totalAreas: z.number() }),
});
export const listingCitiesResponseSchema = envelope(z.array(listingAreaSchema));
export const listingCreatedResponseSchema = envelope(z.object({ id: z.string() }));
export const areaNameResponseSchema = envelope(areaNameSchema);
/** Trang nhà cho sitemap, chia lô cố định. `meta.pages` là tổng số lô. */
export const listingSitemapResponseSchema = z.object({
  data: z.array(
    listingCardSchema
      .pick({ id: true, addressLine: true, city: true, state: true, postalCode: true })
      .extend({ updatedAt: z.string() }),
  ),
  meta: z.object({ pages: z.number() }),
});
/** Thành phố (`zip` là `null`) và ZIP đủ nhà để lập chỉ mục. */
export const sitemapAreasResponseSchema = envelope(
  z.array(z.object({ state: z.string(), city: z.string(), zip: z.string().nullable() })),
);
