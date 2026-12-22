import { describe, expect, it } from 'vitest';
import { estimateMonthlyPayment } from './mortgage';

describe('estimateMonthlyPayment', () => {
  it('tính P&I theo công thức chuẩn ($400k, 20% trả trước, 6.5%, 30 năm)', () => {
    const result = estimateMonthlyPayment({
      priceUsd: 400_000,
      downPaymentPct: 20,
      rateApr: 6.5,
      termYears: 30,
    });
    expect(result.loanUsd).toBe(320_000);
    expect(result.principalAndInterestUsd).toBeCloseTo(2022.62, 2);
    expect(result.totalMonthlyUsd).toBe(result.principalAndInterestUsd);
  });

  it('cộng thuế, bảo hiểm và HOA theo tháng', () => {
    const result = estimateMonthlyPayment({
      priceUsd: 400_000,
      downPaymentPct: 20,
      rateApr: 6.5,
      termYears: 30,
      propertyTaxYearlyUsd: 4800,
      homeInsuranceYearlyUsd: 1200,
      hoaMonthlyUsd: 150,
    });
    expect(result.propertyTaxUsd).toBe(400);
    expect(result.insuranceUsd).toBe(100);
    expect(result.totalMonthlyUsd).toBeCloseTo(2022.62 + 400 + 100 + 150, 2);
  });

  it('lãi bằng 0 thì chia đều gốc', () => {
    const result = estimateMonthlyPayment({
      priceUsd: 360_000,
      downPaymentPct: 0,
      rateApr: 0,
      termYears: 30,
    });
    expect(result.principalAndInterestUsd).toBe(1000);
  });

  it('trả đủ tiền mặt thì không có khoản vay', () => {
    const result = estimateMonthlyPayment({
      priceUsd: 500_000,
      downPaymentPct: 100,
      rateApr: 7,
      termYears: 30,
    });
    expect(result.loanUsd).toBe(0);
    expect(result.principalAndInterestUsd).toBe(0);
  });

  it('từ chối đầu vào vô lý', () => {
    expect(() =>
      estimateMonthlyPayment({ priceUsd: 1, downPaymentPct: 120, rateApr: 5, termYears: 30 }),
    ).toThrow(RangeError);
    expect(() =>
      estimateMonthlyPayment({ priceUsd: 1, downPaymentPct: 10, rateApr: 5, termYears: 0 }),
    ).toThrow(RangeError);
  });
});
