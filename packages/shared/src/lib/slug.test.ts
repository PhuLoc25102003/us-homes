import { describe, expect, it } from 'vitest';
import { areaPath, listingPath, slugify } from './slug';

describe('slugify', () => {
  it('chữ thường, bỏ dấu và ký tự lạ, gạch ngang đơn', () => {
    expect(slugify('San José')).toBe('san-jose');
    expect(slugify('  123 Main St., Apt #4  ')).toBe('123-main-st-apt-4');
    expect(slugify('Rock & Roll')).toBe('rock-and-roll');
  });
});

describe('listingPath', () => {
  it('ghép bang, thành phố, địa chỉ + ZIP và id', () => {
    expect(
      listingPath({
        id: 'abc123',
        addressLine: '123 Main St',
        city: 'San Jose',
        state: 'CA',
        postalCode: '95112',
      }),
    ).toBe('/homes/ca/san-jose/123-main-st-95112/abc123');
  });
});

describe('areaPath', () => {
  it('thành phố và ZIP', () => {
    expect(areaPath('CA', 'San Jose')).toBe('/ca/san-jose');
    expect(areaPath('CA', 'San Jose', '95112')).toBe('/ca/san-jose/95112');
  });
});
