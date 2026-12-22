import { describe, expect, it } from 'vitest';
import { searchParsers, toFilters, type SearchState } from './search-params';

const empty: SearchState = {
  state: null,
  city: null,
  zip: null,
  type: null,
  minPrice: null,
  maxPrice: null,
  beds: null,
  baths: null,
  sort: 'newest',
  view: 'list',
  bbox: null,
};

describe('toFilters', () => {
  it('bỏ giá trị rỗng, luôn lọc nhà đang bán', () => {
    expect(toFilters(empty)).toEqual({ status: 'active', sort: 'newest' });
  });

  it('đổi bang thành chữ hoa và giữ số 0', () => {
    expect(toFilters({ ...empty, state: 'ca', beds: 0, minPrice: 0, city: 'San Jose' })).toEqual({
      status: 'active',
      sort: 'newest',
      state: 'CA',
      city: 'San Jose',
      minPrice: 0,
      beds: 0,
    });
  });
});

describe('nơi và giá viết tắt', () => {
  it('hiểu câu gõ ở trang chủ, đổi chỗ khoảng giá nhập ngược', () => {
    expect(toFilters({ ...empty, city: 'Austin, TX', minPrice: 9, maxPrice: 5 })).toEqual({
      status: 'active',
      sort: 'newest',
      city: 'Austin',
      state: 'TX',
      minPrice: 5,
      maxPrice: 9,
    });
  });
});

describe('khung bản đồ trên URL', () => {
  const { bbox } = searchParsers;

  it('đọc được, làm tròn khi ghi', () => {
    expect(bbox.parse('-122,37,-121.5,37.5')).toEqual([-122, 37, -121.5, 37.5]);
    expect(bbox.serialize([-122.123456, 37, -121.5, 37.5])).toBe('-122.1235,37,-121.5,37.5');
  });

  it.each(['', 'a,b,c,d', '1,2,3', '-121,37,-122,38', '-200,0,0,10'])('bỏ khung sai: %s', (text) =>
    expect(bbox.parse(text)).toBeNull(),
  );
});
