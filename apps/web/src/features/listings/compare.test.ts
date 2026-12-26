import { describe, expect, it } from 'vitest';
import {
  bestIndexes,
  comparablePriorities,
  compareFeatures,
  compareParser,
  isDifferent,
  monthlyPayment,
  pickMatch,
  serializeCompared,
} from './compare';

describe('so sánh nhà', () => {
  it('URL chỉ giữ id hợp lệ, không trùng, tối đa bốn', () => {
    expect(compareParser.parse('a,b,a')).toEqual(['a', 'b']);
    expect(compareParser.parse('a,,../b,<i>,c,d,e,f')).toEqual(['a', 'c', 'd', 'e']);
    expect(serializeCompared('/x', { homes: ['a', 'b'] })).toBe('/x?homes=a,b');
    expect(serializeCompared('/x', { homes: [] })).toBe('/x');
  });

  it('tách đặc điểm căn nào cũng có với đặc điểm chỉ một số căn có, bỏ thứ ít người tìm', () => {
    expect(
      compareFeatures([
        { features: ['fireplace', 'carpet', 'pool'] },
        { features: ['fireplace', 'carpet'] },
      ]),
    ).toEqual({ shared: ['fireplace'], some: ['pool'] });
  });

  it('khác nhau khi có hai giá trị, kể cả khi một nhà không ghi', () => {
    expect(isDifferent(['3', '3'])).toBe(false);
    expect(isDifferent(['3', '4', '3'])).toBe(true);
    expect(isDifferent(['3', null])).toBe(true);
    expect(isDifferent([null, null])).toBe(false);
  });

  it('tiền mỗi tháng cộng thuế, bảo hiểm và HOA, thiếu thuế thì ước tính', () => {
    const home = {
      type: 'condo' as const,
      priceUsd: 500_000,
      propertyTaxYearlyUsd: null,
      hoaMonthlyUsd: null,
    };
    const base = monthlyPayment(home);
    // Vay 2.594,39, thuế 458,33, bảo hiểm 250.
    expect(base).toBeCloseTo(3302.72, 1);
    expect(monthlyPayment({ ...home, propertyTaxYearlyUsd: 1200, hoaMonthlyUsd: 50 })).toBeCloseTo(
      base - 458.33 + 150,
      1,
    );
  });
});

const HOME = {
  type: 'single_family' as const,
  status: 'active' as const,
  priceUsd: 700_000,
  propertyTaxYearlyUsd: null,
  hoaMonthlyUsd: null,
  sqft: 1500,
  beds: 3,
  yearBuilt: 1990 as number | null,
};
const cheap = { ...HOME, name: 'cheap', priceUsd: 500_000, sqft: 1000, beds: 2 };
const big = { ...HOME, name: 'big', priceUsd: 900_000, sqft: 2500, beds: 4, yearBuilt: 2010 };
const middle = { ...HOME, name: 'middle' };

describe('căn hợp nhất', () => {
  it('chưa chọn gì thì hỏi, không tự khuyên', () => {
    expect(pickMatch([cheap, big], [])).toEqual({ kind: 'ask' });
  });

  it('nêu điểm hơn và điểm thua, điều khách chọn đứng trước', () => {
    expect(pickMatch([cheap, big, middle], ['cost'])).toEqual({
      kind: 'match',
      home: cheap,
      facts: [
        { kind: 'best', priority: 'cost' },
        { kind: 'behind', priority: 'space', other: big },
        { kind: 'behind', priority: 'rooms', other: big },
        { kind: 'behind', priority: 'newer', other: big },
      ],
    });
    expect(pickMatch([cheap, big, middle], ['space', 'rooms', 'cost'])).toMatchObject({
      kind: 'match',
      home: big,
    });
  });

  it('bằng điểm thì nói là bằng', () => {
    expect(pickMatch([cheap, big], ['cost', 'space'])).toEqual({
      kind: 'tie',
      homes: [cheap, big],
    });
    expect(pickMatch([middle, { ...middle }], ['newer'])).toMatchObject({ kind: 'tie' });
  });

  it('không bao giờ khuyên nhà hết bán', () => {
    const sold = { ...cheap, status: 'sold' as const };
    expect(pickMatch([sold, big, middle], ['cost'])).toMatchObject({ home: middle });
    expect(pickMatch([sold, big], ['cost'])).toEqual({ kind: 'onlyOne', home: big });
    expect(pickMatch([sold, { ...big, status: 'pending' as const }], [])).toEqual({
      kind: 'noneForSale',
    });
  });

  it('nhà không ghi năm xây thì không thắng nhờ năm xây, và nói là không ghi', () => {
    const noYear = { ...cheap, yearBuilt: null };
    expect(pickMatch([noYear, big, middle], ['newer'])).toMatchObject({ home: big });
    expect(pickMatch([noYear, big, middle], ['cost'])).toMatchObject({
      home: noYear,
      facts: expect.arrayContaining([{ kind: 'unknown', priority: 'newer' }]),
    });
  });

  it('chưa đủ hai nhà ghi năm xây thì không so năm xây, không nói là hợp như nhau', () => {
    const noYear = (home: typeof cheap) => ({ ...home, yearBuilt: null });
    for (const homes of [
      [cheap, big, middle].map(noYear),
      [cheap, noYear(big), noYear(middle)],
      // Nhà hết bán có ghi cũng không tính.
      [cheap, noYear(big), { ...middle, status: 'sold' as const }],
    ]) {
      expect(comparablePriorities(homes)).toEqual(['cost', 'space', 'rooms']);
      expect(pickMatch(homes, ['newer'])).toEqual({ kind: 'ask' });
      expect(pickMatch(homes, ['newer', 'cost'])).toMatchObject({ home: { name: 'cheap' } });
    }
    expect(comparablePriorities([cheap, big])).toContain('newer');
  });

  it('đánh dấu số tốt nhất, bỏ qua dòng không so được', () => {
    expect(bestIndexes([3, 1, 1], 'low')).toEqual([1, 2]);
    expect(bestIndexes([3, null, 5], 'high')).toEqual([2]);
    expect(bestIndexes([3, 3], 'low')).toEqual([]);
    expect(bestIndexes([3, null], 'low')).toEqual([]);
  });
});
