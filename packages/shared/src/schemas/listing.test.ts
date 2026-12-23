import { describe, expect, it } from 'vitest';
import { createListingSchema, updateListingSchema } from './listing';

const home = {
  type: 'condo',
  priceUsd: 700_000,
  beds: 2,
  baths: 2,
  addressLine: '5 Market St',
  city: 'San Jose',
  state: 'ca',
  postalCode: '95113',
};

describe('updateListingSchema', () => {
  it('chỉ trả về trường được gửi, không tự điền mô tả rỗng', () => {
    expect(updateListingSchema.parse({ priceUsd: 1 })).toEqual({ priceUsd: 1 });
  });

  it('không có thay đổi nào thì báo lỗi', () => {
    expect(updateListingSchema.safeParse({}).success).toBe(false);
  });

  it('gửi null để xoá trường không bắt buộc, không xoá được trường bắt buộc', () => {
    expect(updateListingSchema.parse({ sqft: null, yearBuilt: null })).toEqual({
      sqft: null,
      yearBuilt: null,
    });
    expect(updateListingSchema.safeParse({ priceUsd: null }).success).toBe(false);
  });
});

describe('createListingSchema', () => {
  it('toạ độ không bắt buộc, nhưng gửi thì phải đủ cặp', () => {
    expect(createListingSchema.parse(home)).toMatchObject({ state: 'CA', description: '' });
    expect(createListingSchema.safeParse({ ...home, latitude: 37 }).success).toBe(false);
    expect(createListingSchema.safeParse({ ...home, latitude: 37, longitude: -121 }).success).toBe(
      true,
    );
  });

  it('số vượt giới hạn của database thì báo lỗi', () => {
    expect(createListingSchema.safeParse({ ...home, priceUsd: 3_000_000_000 }).success).toBe(false);
  });
});
