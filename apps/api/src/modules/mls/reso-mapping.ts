import { MAX_LISTING_PHOTOS, type ListingStatus, type PropertyType } from '@homes/shared';
import { z } from 'zod';
import { toFeatures } from './reso-features';

/** Kiểu số nguyên của Postgres. */
const MAX_INT = 2_147_483_647;
const SQFT_PER_ACRE = 43_560;
const MAX_DESCRIPTION = 5000;

/** So tên không phân biệt hoa thường, khoảng trắng: `Active Under Contract`, `ActiveUnderContract`. */
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');

/** Trường phụ sai thì bỏ riêng trường đó, không bỏ cả nhà. */
const optional = <T extends z.ZodType>(schema: T) => schema.nullish().catch(null);
const amount = optional(z.number().positive().max(MAX_INT));
const text = optional(z.string().trim().min(1).max(200));
const required = (max: number) => z.string().trim().min(1).max(max);

const headerSchema = z.object({
  ListingKey: z.union([z.string(), z.number()]).transform(String).pipe(required(255)),
  ModificationTimestamp: optional(z.coerce.date()),
  StandardStatus: optional(z.string()),
  PropertyType: optional(z.string()),
  PropertySubType: optional(z.string()),
  InternetEntireListingDisplayYN: optional(z.boolean()),
  InternetAddressDisplayYN: optional(z.boolean()),
});

export interface RecordHeader {
  key: string;
  modifiedAt: Date | null;
  status: ListingStatus;
  /** `null` khi web không đăng loại này: cho thuê, thương mại. */
  type: PropertyType | null;
  /** Người bán không cho đăng nhà, hoặc không cho hiện địa chỉ. */
  isOptedOut: boolean;
}

const STATUSES: Record<string, ListingStatus> = {
  active: 'active',
  activeundercontract: 'pending',
  pending: 'pending',
  closed: 'sold',
};

const SALE_TYPES = ['residential', 'residentialincome', 'land', 'manufacturedinpark'];
const SUBTYPES: Record<string, PropertyType> = {
  condominium: 'condo',
  apartment: 'condo',
  stockcooperative: 'condo',
  townhouse: 'townhouse',
  duplex: 'multi_family',
  triplex: 'multi_family',
  quadruplex: 'multi_family',
  multifamily: 'multi_family',
  manufacturedhome: 'manufactured',
  manufacturedonland: 'manufactured',
  mobilehome: 'manufactured',
  unimprovedland: 'land',
};

function toType(type: string, subtype: string): PropertyType | null {
  const name = normalize(type);
  if (!SALE_TYPES.includes(name)) return null;
  if (name === 'land') return 'land';
  if (name === 'manufacturedinpark') return 'manufactured';
  const known = SUBTYPES[normalize(subtype)];
  if (known) return known;
  return name === 'residentialincome' ? 'multi_family' : 'single_family';
}

/** Phần đủ để biết nhà nào, còn được hiện không. `null` khi không có mã nhà. */
export function readHeader(record: unknown): RecordHeader | null {
  const parsed = headerSchema.safeParse(record);
  if (!parsed.success) return null;
  const { data } = parsed;
  return {
    key: data.ListingKey,
    modifiedAt: data.ModificationTimestamp ?? null,
    // Hết hạn, rút lại, sắp bán: chưa hoặc không còn được đăng.
    status: STATUSES[normalize(data.StandardStatus ?? '')] ?? 'off_market',
    type: toType(data.PropertyType ?? '', data.PropertySubType ?? ''),
    isOptedOut:
      data.InternetEntireListingDisplayYN === false || data.InternetAddressDisplayYN === false,
  };
}

export const isOnMarket = ({ status, type, isOptedOut }: RecordHeader) =>
  (status === 'active' || status === 'pending') && type !== null && !isOptedOut;

const mediaSchema = z.object({
  MediaURL: z.url({ protocol: /^https$/ }),
  Order: optional(z.number()),
  MediaCategory: optional(z.string()),
  ShortDescription: optional(z.string().trim()),
  ImageWidth: optional(z.number().int().positive().max(MAX_INT)),
  ImageHeight: optional(z.number().int().positive().max(MAX_INT)),
});

const homeSchema = z.object({
  ListPrice: z.number().positive().max(MAX_INT).transform(Math.round),
  ListOfficeName: required(200),
  BedroomsTotal: optional(z.number().int().min(0).max(100)),
  BathroomsFull: optional(z.number().min(0).max(100)),
  BathroomsHalf: optional(z.number().min(0).max(100)),
  BathroomsTotalInteger: optional(z.number().min(0).max(100)),
  LivingArea: amount,
  LotSizeSquareFeet: amount,
  LotSizeAcres: amount,
  YearBuilt: optional(z.number().int().min(1600).max(2200)),
  Stories: optional(z.number().int().min(1).max(100)),
  GarageSpaces: optional(z.number().min(0).max(50).transform(Math.round)),
  AssociationFee: optional(z.number().min(0).max(MAX_INT)),
  AssociationFeeFrequency: text,
  TaxAnnualAmount: amount,
  StreetNumber: optional(
    z.union([z.string(), z.number()]).transform((value) => String(value).trim()),
  ),
  StreetDirPrefix: text,
  StreetName: text,
  StreetSuffix: text,
  StreetDirSuffix: text,
  UnitNumber: text,
  UnparsedAddress: text,
  City: required(100),
  StateOrProvince: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2}$/)
    .toUpperCase(),
  PostalCode: z
    .string()
    .trim()
    .regex(/^\d{5}(-?\d{4})?$/)
    .transform((zip) => zip.slice(0, 5)),
  // Ngoài nước Mỹ, kể cả (0, 0), là toạ độ nhập sai.
  Latitude: optional(z.number().min(15).max(72)),
  Longitude: optional(z.number().min(-180).max(-64)),
  PublicRemarks: optional(z.string()),
  OriginalEntryTimestamp: optional(z.coerce.date()),
  Media: z.array(z.unknown()).nullish().catch(null),
});
type HomeRecord = z.infer<typeof homeSchema>;

const MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, semiannually: 6, annually: 12 };

/** Không rõ kỳ hạn thì bỏ trống, còn hơn hiện sai số tiền. */
function monthlyFee({ AssociationFee: fee, AssociationFeeFrequency: frequency }: HomeRecord) {
  const months = MONTHS[normalize(frequency ?? '')];
  return typeof fee === 'number' && months ? Math.round(fee / months) : null;
}

function addressOf(home: HomeRecord): string | null {
  const { StreetNumber, StreetName, UnitNumber } = home;
  if (!StreetNumber || !StreetName) return home.UnparsedAddress?.split(',')[0]?.trim() || null;
  return [
    StreetNumber,
    home.StreetDirPrefix,
    StreetName,
    home.StreetSuffix,
    home.StreetDirSuffix,
    UnitNumber && `Unit ${UnitNumber}`,
  ]
    .filter(Boolean)
    .join(' ');
}

function photosOf(media: unknown[], hosts: string[]) {
  return media
    .map((item) => mediaSchema.safeParse(item).data)
    .filter((item) => item !== undefined)
    .filter(({ MediaCategory }) => !MediaCategory || normalize(MediaCategory) === 'photo')
    .filter(({ MediaURL }) => hosts.includes(new URL(MediaURL).hostname))
    .sort((a, b) => (a.Order ?? MAX_INT) - (b.Order ?? MAX_INT))
    .slice(0, MAX_LISTING_PHOTOS)
    .map((item, position) => ({
      url: item.MediaURL,
      alt: item.ShortDescription?.slice(0, 200) ?? '',
      width: item.ImageWidth ?? null,
      height: item.ImageHeight ?? null,
      position,
    }));
}

const whole = (value: number | null | undefined) => (value ? Math.round(value) : null);

/** Bỏ ký tự NUL: Postgres không lưu được. */
const clean = (value: string) => value.replaceAll('\0', '').trim();

/** Đổi một bản ghi RESO thành dữ liệu nhà. Sai thì trả lý do, chỉ có tên trường, không có giá trị. */
export function toHome(record: unknown, photoHosts: string[]) {
  const parsed = homeSchema.safeParse(record);
  if (!parsed.success) {
    const fields = new Set(parsed.error.issues.map(({ path }) => String(path[0])));
    return { error: `thiếu hoặc sai ${[...fields].join(', ')}` };
  }
  const { data } = parsed;
  const addressLine = addressOf(data);
  if (!addressLine) return { error: 'thiếu địa chỉ' };
  const { Latitude, Longitude, LotSizeSquareFeet: lot, LotSizeAcres: acres } = data;
  return {
    point: Latitude && Longitude ? { latitude: Latitude, longitude: Longitude } : null,
    photos: photosOf(data.Media ?? [], photoHosts),
    listedAt: data.OriginalEntryTimestamp ?? null,
    fields: {
      priceUsd: data.ListPrice,
      beds: data.BedroomsTotal ?? 0,
      baths:
        typeof data.BathroomsFull === 'number'
          ? data.BathroomsFull + (data.BathroomsHalf ?? 0) / 2
          : (data.BathroomsTotalInteger ?? 0),
      sqft: whole(data.LivingArea),
      lotSqft: whole(lot ?? (acres ? Math.min(acres * SQFT_PER_ACRE, MAX_INT) : null)),
      yearBuilt: data.YearBuilt ?? null,
      // Không lấy `StoriesTotal`: đó là số tầng của cả toà nhà.
      stories: data.Stories ?? null,
      garageSpaces: data.GarageSpaces ?? null,
      features: toFeatures(record),
      hoaMonthlyUsd: monthlyFee(data),
      propertyTaxYearlyUsd: whole(data.TaxAnnualAmount),
      addressLine: clean(addressLine),
      city: clean(data.City),
      state: data.StateOrProvince,
      postalCode: data.PostalCode,
      description: clean(data.PublicRemarks ?? '').slice(0, MAX_DESCRIPTION),
      listingBrokerageName: clean(data.ListOfficeName),
    },
  };
}
