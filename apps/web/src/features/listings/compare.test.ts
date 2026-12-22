import { describe, expect, it } from 'vitest';
import { compareParser, isDifferent, monthlyPayment, serializeCompared } from './compare';

describe('so sánh nhà', () => {
  it('URL chỉ giữ id hợp lệ, không trùng, tối đa bốn', () => {
    expect(compareParser.parse('a,b,a')).toEqual(['a', 'b']);
    expect(compareParser.parse('a,,../b,<i>,c,d,e,f')).toEqual(['a', 'c', 'd', 'e']);
    expect(serializeCompared('/x', { homes: ['a', 'b'] })).toBe('/x?homes=a,b');
    expect(serializeCompared('/x', { homes: [] })).toBe('/x');
  });

  it('khác nhau khi có hai giá trị, kể cả khi một nhà không ghi', () => {
    expect(isDifferent(['3', '3'])).toBe(false);
    expect(isDifferent(['3', '4', '3'])).toBe(true);
    expect(isDifferent(['3', null])).toBe(true);
    expect(isDifferent([null, null])).toBe(false);
  });

  it('trả góp cộng thuế và HOA, thiếu thì bỏ qua', () => {
    const home = { priceUsd: 500_000, propertyTaxYearlyUsd: null, hoaMonthlyUsd: null };
    const base = monthlyPayment(home);
    expect(base).toBeCloseTo(2594.39, 1);
    expect(monthlyPayment({ ...home, propertyTaxYearlyUsd: 1200, hoaMonthlyUsd: 50 })).toBeCloseTo(
      base + 150,
      1,
    );
  });
});
