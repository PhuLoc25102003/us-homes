import { describe, expect, it } from 'vitest';
import { toFilters, type SearchState } from './search-params';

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
