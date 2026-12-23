import { describe, expect, it } from 'vitest';
import { estimateHomeCost, monthlyLimits, type HomeCostFacts } from './mortgage';

const HOME: HomeCostFacts = {
  type: 'single_family',
  priceUsd: 400_000,
  propertyTaxYearlyUsd: 4800,
  hoaMonthlyUsd: 150,
};
const cost = (choice = {}, home: Partial<HomeCostFacts> = {}) =>
  estimateHomeCost({ ...HOME, ...home }, choice);

describe('estimateHomeCost', () => {
  it('tính gốc và lãi theo công thức chuẩn ($400k, 20% trả trước, 6.5%, 30 năm)', () => {
    const result = cost({ rateApr: 6.5 });
    expect(result.loanUsd).toBe(320_000);
    expect(result.principalAndInterestUsd).toBeCloseTo(2022.62, 2);
  });

  it('mỗi tháng cộng thuế, bảo hiểm và HOA, không cộng tiền sửa chữa', () => {
    const result = cost({ rateApr: 6.5, insuranceYearlyUsd: 1200 });
    expect(result.propertyTaxUsd).toBe(400);
    expect(result.insuranceUsd).toBe(100);
    expect(result.repairsUsd).toBeCloseTo(333.33, 2);
    expect(result.monthlyUsd).toBeCloseTo(2022.62 + 400 + 100 + 150, 2);
  });

  it('tin đăng không ghi thuế thì ước tính, ghi 0 thì là 0', () => {
    expect(cost({}, { propertyTaxYearlyUsd: null }).propertyTaxUsd).toBeCloseTo(4400 / 12, 5);
    expect(cost({}, { propertyTaxYearlyUsd: 0 }).propertyTaxUsd).toBe(0);
  });

  it('đất trống không có bảo hiểm nhà và sửa chữa', () => {
    expect(cost({}, { type: 'land' })).toMatchObject({ insuranceUsd: 0, repairsUsd: 0 });
  });

  it('trả trước dưới 20% thì có bảo hiểm khoản vay, đúng 20% thì không', () => {
    expect(cost({ downUsd: 40_000 }).pmiUsd).toBe(150);
    expect(cost({ downUsd: 80_000 }).pmiUsd).toBe(0);
    // Giá lẻ: 20% là số thập phân không biểu diễn đúng được.
    for (let priceUsd = 333_301; priceUsd < 333_400; priceUsd += 1) {
      expect(cost({}, { priceUsd }).pmiUsd).toBe(0);
    }
  });

  it('tiền ngày nhận nhà gồm trả trước và phí thủ tục', () => {
    expect(cost({ downUsd: 50_000 }).cashToCloseUsd).toBe(62_000);
  });

  it('tổng 5 năm và phần thành vốn, lãi bằng 0 để tính tay được', () => {
    const plain = { rateApr: 0, insuranceYearlyUsd: 0, repairsYearlyUsd: 1200, closingUsd: 5000 };
    const result = cost({ ...plain, downUsd: 40_000 }, { hoaMonthlyUsd: null });
    expect(result.principalAndInterestUsd).toBe(1000);
    expect(result.equityUsd).toBeCloseTo(100_000, 5);
    // Bảo hiểm khoản vay hết sau 40 tháng, khi còn nợ 320 nghìn, tức 80% giá nhà.
    expect(result.totalPaidUsd).toBeCloseTo(45_000 + 60_000 + 150 * 40 + 60 * (400 + 100), 5);
  });

  it('trả đủ hoặc thừa tiền mặt thì không có khoản vay', () => {
    expect(cost({ downUsd: 900_000 })).toMatchObject({
      downUsd: 400_000,
      loanUsd: 0,
      principalAndInterestUsd: 0,
      pmiUsd: 0,
      equityUsd: 400_000,
    });
  });

  it('vay ngắn hơn 5 năm thì hết nợ là thôi trả', () => {
    const result = cost({ rateApr: 0, termYears: 2, repairsYearlyUsd: 0, insuranceYearlyUsd: 0 });
    expect(result.equityUsd).toBeCloseTo(400_000, 5);
    expect(result.totalPaidUsd).toBeCloseTo(400_000 + 12_000 + 60 * 550, 5);
  });

  it('từ chối đầu vào vô lý', () => {
    expect(() => cost({ downUsd: -1 })).toThrow(RangeError);
    expect(() => cost({ termYears: 0 })).toThrow(RangeError);
    expect(() => cost({ rateApr: NaN })).toThrow(RangeError);
  });
});

it('monthlyLimits: so cột có sẵn với mức mới cũng là so tiền mỗi tháng với mức khách nhập', () => {
  for (const downUsd of [0, 30_000, 80_000, 200_000]) {
    const { monthlyUsd, pmiUsd } = cost({ downUsd });
    const { noPmiPriceUsd, withoutPmiUsd, withPmiUsd } = monthlyLimits(monthlyUsd, downUsd);
    expect(HOME.priceUsd > noPmiPriceUsd).toBe(pmiUsd > 0);
    const noDown = cost({ downUsd: 0 });
    const column = pmiUsd > 0 ? noDown.monthlyUsd : noDown.monthlyUsd - noDown.pmiUsd;
    expect(column).toBeCloseTo(pmiUsd > 0 ? withPmiUsd : withoutPmiUsd, 6);
  }
});
