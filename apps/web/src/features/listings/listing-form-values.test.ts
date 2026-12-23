import { updateListingSchema, type CreateListingInput } from '@homes/shared';
import { describe, expect, it } from 'vitest';
import { parseNumber, toUpdate } from './listing-form-values';

describe('parseNumber', () => {
  it.each([
    ['$1,450,000', 1_450_000],
    ['2.5', 2.5],
    ['0', 0],
    [' ', undefined],
    [undefined, undefined],
    ['abc', NaN],
  ])('%s', (typed, expected) => expect(parseNumber(typed)).toBe(expected));
});

it('ô không bắt buộc để trống được gửi là null để xoá giá trị cũ', () => {
  const values = { priceUsd: 5, yearBuilt: 1990 } as CreateListingInput;
  const update = toUpdate(values);
  expect(update).toMatchObject({ priceUsd: 5, yearBuilt: 1990, sqft: null, hoaMonthlyUsd: null });
  expect(updateListingSchema.safeParse(update).success).toBe(true);
});
