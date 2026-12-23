import { describe, expect, it } from 'vitest';
import { estimateSale, type SaleChoice } from './sale';

const sale = (choice: Partial<SaleChoice> = {}) =>
  estimateSale({
    priceUsd: 500_000,
    owedUsd: 200_000,
    agentFeesPct: 5,
    closingPct: 2,
    repairsUsd: 3000,
    ...choice,
  });

describe('estimateSale', () => {
  it('trừ nợ, phí agent, phí thủ tục và sửa chữa khỏi giá bán', () => {
    expect(sale()).toEqual({ agentFeesUsd: 25_000, closingUsd: 10_000, takeHomeUsd: 262_000 });
  });

  it('nợ nhiều hơn tiền bán thì số nhận về là âm', () => {
    expect(sale({ owedUsd: 490_000 }).takeHomeUsd).toBe(-28_000);
  });

  it('chủ nhà không thuê agent thì phí là 0', () => {
    expect(sale({ agentFeesPct: 0 }).agentFeesUsd).toBe(0);
  });

  it.each([{ priceUsd: 0 }, { priceUsd: NaN }, { owedUsd: -1 }, { agentFeesPct: 101 }])(
    'không nhận %o',
    (choice) => {
      expect(() => sale(choice)).toThrow(RangeError);
    },
  );
});
