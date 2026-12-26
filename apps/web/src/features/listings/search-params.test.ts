import { describe, expect, it } from 'vitest';
import { searchParsers, toFilters, withoutFilter, type SearchState } from './search-params';

const empty: SearchState = {
  state: null,
  city: null,
  zip: null,
  type: null,
  minPrice: null,
  maxPrice: null,
  beds: null,
  baths: null,
  minSqft: null,
  minYear: null,
  maxHoa: null,
  minGarage: null,
  maxStories: null,
  features: null,
  maxMonthly: null,
  downUsd: null,
  keyword: null,
  openHouse: null,
  sort: 'newest',
  view: 'split',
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

describe('điều kiện thêm', () => {
  it('đọc từ URL, ngoài giới hạn của API thì coi như không lọc', () => {
    expect(searchParsers.minSqft.parse('1500')).toBe(1500);
    expect(searchParsers.maxHoa.parse('0')).toBe(0);
    expect(searchParsers.keyword.parse(' 50% off ')).toBe('50% off');
    for (const text of ['', '19', '1990.5', 'abc'])
      expect(searchParsers.minYear.parse(text)).toBeNull();
    for (const text of ['', 'a', 'a'.repeat(51)])
      expect(searchParsers.keyword.parse(text)).toBeNull();
  });

  it('đặc điểm trên URL luôn cùng một thứ tự, mục lạ thì coi như không lọc', () => {
    expect(searchParsers.features.parse('pool,fireplace')).toBe('fireplace,pool');
    expect(searchParsers.features.parse('near_church')).toBeNull();
    expect(toFilters({ ...empty, features: 'pool', minGarage: 2, maxStories: 1 })).toMatchObject({
      features: 'pool',
      minGarage: 2,
      maxStories: 1,
    });
  });

  it('tiền trả trước chỉ gửi đi khi có mức trả mỗi tháng', () => {
    expect(toFilters({ ...empty, downUsd: 50_000 })).not.toHaveProperty('downUsd');
    expect(toFilters({ ...empty, maxMonthly: 4000, downUsd: 0 })).toMatchObject({
      maxMonthly: 4000,
      downUsd: 0,
    });
  });

  it('gửi lên API, kể cả HOA bằng 0', () => {
    expect(
      toFilters({ ...empty, minSqft: 900, minYear: 1990, maxHoa: 0, keyword: 'pool' }),
    ).toEqual({
      status: 'active',
      sort: 'newest',
      minSqft: 900,
      minYear: 1990,
      maxHoa: 0,
      keyword: 'pool',
    });
  });

  it('bỏ nơi chốn thì bỏ luôn vùng bản đồ', () => {
    expect(withoutFilter('price')).toEqual({ minPrice: null, maxPrice: null });
    expect(withoutFilter('place')).toEqual({ state: null, city: null, zip: null, bbox: null });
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
