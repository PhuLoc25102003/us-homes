import type { CreateListingInput, ListingDetail, UpdateListingInput } from '@homes/shared';

/** Các trường không bắt buộc: để trống khi sửa nghĩa là xoá giá trị cũ. */
const CLEARABLE = [
  'sqft',
  'lotSqft',
  'yearBuilt',
  'stories',
  'garageSpaces',
  'renovatedYear',
  'roofYear',
  'hoaMonthlyUsd',
  'propertyTaxYearlyUsd',
] as const;

/** Đọc số người dùng gõ, chấp nhận `$1,450,000`. Ô trống là `undefined`, chữ là `NaN`. */
export function parseNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return value;
  const digits = String(value ?? '').replace(/[$,\s]/g, '');
  return digits === '' ? undefined : Number(digits);
}

/** Toạ độ không đưa vào form: API tự tìm lại khi địa chỉ đổi. */
export function toFormValues(home: ListingDetail) {
  const { status, type, priceUsd, beds, baths, addressLine, city, state, postalCode } = home;
  return {
    status,
    type,
    priceUsd,
    beds,
    baths,
    addressLine,
    city,
    state,
    postalCode,
    description: home.description,
    sqft: home.sqft ?? undefined,
    lotSqft: home.lotSqft ?? undefined,
    yearBuilt: home.yearBuilt ?? undefined,
    stories: home.stories ?? undefined,
    garageSpaces: home.garageSpaces ?? undefined,
    renovatedYear: home.renovatedYear ?? undefined,
    roofYear: home.roofYear ?? undefined,
    features: home.features,
    rooms: home.rooms,
    hoaMonthlyUsd: home.hoaMonthlyUsd ?? undefined,
    propertyTaxYearlyUsd: home.propertyTaxYearlyUsd ?? undefined,
  };
}

/** Nhà mới giống nhà có sẵn. Địa chỉ để trống, vì trùng địa chỉ thì là hai lần đăng một nhà. */
export const toCopyValues = (home: ListingDetail) => ({
  ...toFormValues(home),
  status: 'active' as const,
  addressLine: '',
});

export function toUpdate(values: CreateListingInput): UpdateListingInput {
  const cleared = Object.fromEntries(CLEARABLE.map((name) => [name, values[name] ?? null]));
  return { ...values, ...cleared };
}
