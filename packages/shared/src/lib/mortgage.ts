import type { PropertyType } from '../schemas/listing';

/** Khoản vay giả định khi khách chưa nhập số của mình. */
export const DEFAULT_LOAN = { downPaymentPct: 20, rateApr: 6.75, termYears: 30 } as const;

/**
 * Mức ước tính cho khoản tin đăng không ghi, phần trăm. Thuế, bảo hiểm, sửa chữa tính trên giá nhà
 * mỗi năm; phí thủ tục tính một lần; `pmi` là bảo hiểm khoản vay, trên số tiền vay mỗi năm.
 *
 * Đổi số ở đây hoặc ở `DEFAULT_LOAN` thì thêm migration dựng lại các cột `monthly…Usd` của
 * `Listing`, vì bộ lọc theo tiền mỗi tháng dùng các cột đó.
 */
export const COST_RATES = {
  propertyTax: 1.1,
  insurance: 0.6,
  repairs: 1,
  closing: 3,
  pmi: 0.5,
} as const;

/** Số năm của tổng chi phí. */
export const COST_YEARS = 5;

export interface HomeCostFacts {
  type: PropertyType;
  priceUsd: number;
  propertyTaxYearlyUsd: number | null;
  hoaMonthlyUsd: number | null;
}

/** Số khách tự nhập. Bỏ trống thì lấy từ tin đăng, không có nữa thì ước tính. */
export interface CostChoice {
  downUsd?: number;
  /** Lãi suất năm theo phần trăm, ví dụ 6.75. */
  rateApr?: number;
  termYears?: number;
  propertyTaxYearlyUsd?: number;
  insuranceYearlyUsd?: number;
  repairsYearlyUsd?: number;
  closingUsd?: number;
}

export interface HomeCost {
  downUsd: number;
  closingUsd: number;
  /** Trả trước cộng phí thủ tục: tiền cần có ngày nhận nhà. */
  cashToCloseUsd: number;
  loanUsd: number;
  principalAndInterestUsd: number;
  propertyTaxUsd: number;
  insuranceUsd: number;
  pmiUsd: number;
  hoaUsd: number;
  /** Tiền phải trả mỗi tháng, không gồm sửa chữa. */
  monthlyUsd: number;
  /** Nên để dành mỗi tháng. */
  repairsUsd: number;
  /** Mọi khoản trong `COST_YEARS` năm, kể cả tiền ngày nhận nhà và sửa chữa. */
  totalPaidUsd: number;
  /** Phần của `totalPaidUsd` thành vốn của mình: trả trước và gốc đã trả. */
  equityUsd: number;
}

/** Trả dưới một phần năm giá nhà (20%) thì ngân hàng thường đòi bảo hiểm khoản vay. */
const NO_PMI_SHARE = 5;

/** Tiền gốc và lãi mỗi tháng cho 1 USD vay. Lãi bằng 0 thì chia đều gốc. */
function monthlyFactor(rateApr: number, termYears: number) {
  const months = Math.round(termYears * 12);
  const rate = rateApr / 100 / 12;
  return rate === 0 ? 1 / months : rate / (1 - Math.pow(1 + rate, -months));
}

/** Mức ước tính theo loại nhà. Đất trống không có nhà để bảo hiểm hay sửa. */
export function assumedCosts({ type, priceUsd }: Pick<HomeCostFacts, 'type' | 'priceUsd'>) {
  const share = (percent: number) => (priceUsd * percent) / 100;
  const building = type === 'land' ? 0 : 1;
  return {
    downUsd: share(DEFAULT_LOAN.downPaymentPct),
    propertyTaxYearlyUsd: share(COST_RATES.propertyTax),
    insuranceYearlyUsd: share(COST_RATES.insurance) * building,
    repairsYearlyUsd: share(COST_RATES.repairs) * building,
    closingUsd: share(COST_RATES.closing),
  };
}

/**
 * Chi phí thật của một căn nhà. Chỉ là ước tính, giao diện phải ghi rõ: coi như lãi suất, thuế và giá
 * nhà không đổi. Trả trước nhiều hơn giá nhà thì coi như trả đủ.
 */
export function estimateHomeCost(home: HomeCostFacts, choice: CostChoice = {}): HomeCost {
  const assumed = assumedCosts(home);
  const {
    rateApr = DEFAULT_LOAN.rateApr,
    termYears = DEFAULT_LOAN.termYears,
    propertyTaxYearlyUsd = home.propertyTaxYearlyUsd ?? assumed.propertyTaxYearlyUsd,
    insuranceYearlyUsd = assumed.insuranceYearlyUsd,
    repairsYearlyUsd = assumed.repairsYearlyUsd,
    closingUsd = assumed.closingUsd,
  } = choice;
  const { priceUsd } = home;
  const downUsd = Math.min(choice.downUsd ?? assumed.downUsd, priceUsd);
  const amounts = [
    priceUsd,
    downUsd,
    rateApr,
    propertyTaxYearlyUsd,
    insuranceYearlyUsd,
    repairsYearlyUsd,
    closingUsd,
  ];
  if (termYears <= 0 || !amounts.every((amount) => amount >= 0)) {
    throw new RangeError('Invalid home cost input');
  }

  const loanUsd = priceUsd - downUsd;
  const principalAndInterestUsd = loanUsd * monthlyFactor(rateApr, termYears);
  const pmiMonthly = (loanUsd * COST_RATES.pmi) / 100 / 12;
  // Bỏ qua phần lẻ dưới một xu, để đúng 20% không bị tính là thiếu.
  const needsPmi = (balance: number) => priceUsd - balance < priceUsd / NO_PMI_SHARE - 0.01;
  const pmiUsd = needsPmi(loanUsd) ? pmiMonthly : 0;
  const propertyTaxUsd = propertyTaxYearlyUsd / 12;
  const insuranceUsd = insuranceYearlyUsd / 12;
  const repairsUsd = repairsYearlyUsd / 12;
  const hoaUsd = home.hoaMonthlyUsd ?? 0;
  const upkeep = propertyTaxUsd + insuranceUsd + hoaUsd;

  let balance = loanUsd;
  let loanPaid = 0;
  for (let month = 0; month < Math.min(COST_YEARS, termYears) * 12; month += 1) {
    if (needsPmi(balance)) loanPaid += pmiMonthly;
    loanPaid += principalAndInterestUsd;
    balance -= principalAndInterestUsd - (balance * rateApr) / 100 / 12;
  }
  const cashToCloseUsd = downUsd + closingUsd;
  return {
    downUsd,
    closingUsd,
    cashToCloseUsd,
    loanUsd,
    principalAndInterestUsd,
    propertyTaxUsd,
    insuranceUsd,
    pmiUsd,
    hoaUsd,
    monthlyUsd: principalAndInterestUsd + pmiUsd + upkeep,
    repairsUsd,
    totalPaidUsd: cashToCloseUsd + loanPaid + (upkeep + repairsUsd) * COST_YEARS * 12,
    equityUsd: priceUsd - Math.max(0, balance),
  };
}

/**
 * Trả trước `downUsd` và trả tối đa `maxMonthly` mỗi tháng, đổi thành mức so với cột có sẵn trong
 * database: `(giá − trả trước) × k + phí ≤ mức` cũng là `giá × k + phí ≤ mức + trả trước × k`.
 */
export function monthlyLimits(maxMonthly: number, downUsd: number) {
  const factor = monthlyFactor(DEFAULT_LOAN.rateApr, DEFAULT_LOAN.termYears);
  const pmiFactor = factor + COST_RATES.pmi / 100 / 12;
  return {
    /** Giá cao hơn mức này thì phải trả thêm bảo hiểm khoản vay. */
    noPmiPriceUsd: downUsd * NO_PMI_SHARE,
    withoutPmiUsd: maxMonthly + downUsd * factor,
    withPmiUsd: maxMonthly + downUsd * pmiFactor,
  };
}
