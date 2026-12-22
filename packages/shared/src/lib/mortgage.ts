export interface MortgageInput {
  priceUsd: number;
  /** Phần trăm trả trước, 0 đến 100. */
  downPaymentPct: number;
  /** Lãi suất năm theo phần trăm, ví dụ 6.75. */
  rateApr: number;
  termYears: number;
  /** Thuế tài sản mỗi năm (USD), lấy từ listing hoặc ước tính. */
  propertyTaxYearlyUsd?: number;
  homeInsuranceYearlyUsd?: number;
  hoaMonthlyUsd?: number;
}

/** Khoản vay giả định khi khách chưa nhập số của mình. */
export const DEFAULT_LOAN = { downPaymentPct: 20, rateApr: 6.75, termYears: 30 } as const;

export interface MortgageBreakdown {
  loanUsd: number;
  principalAndInterestUsd: number;
  propertyTaxUsd: number;
  insuranceUsd: number;
  hoaUsd: number;
  totalMonthlyUsd: number;
}

const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * Ước tính trả góp hàng tháng (P&I + thuế + bảo hiểm + HOA). Chỉ là ước tính, không tính PMI,
 * UI phải ghi rõ điều này. Lãi bằng 0 thì chia đều gốc.
 */
export function estimateMonthlyPayment(input: MortgageInput): MortgageBreakdown {
  const {
    priceUsd,
    downPaymentPct,
    rateApr,
    termYears,
    propertyTaxYearlyUsd = 0,
    homeInsuranceYearlyUsd = 0,
    hoaMonthlyUsd = 0,
  } = input;
  if (priceUsd < 0 || termYears <= 0 || downPaymentPct < 0 || downPaymentPct > 100) {
    throw new RangeError('Invalid mortgage input');
  }

  const loan = priceUsd * (1 - downPaymentPct / 100);
  const months = Math.round(termYears * 12);
  const monthlyRate = rateApr / 100 / 12;
  const principalAndInterest =
    monthlyRate === 0
      ? loan / months
      : (loan * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));

  const propertyTax = propertyTaxYearlyUsd / 12;
  const insurance = homeInsuranceYearlyUsd / 12;
  return {
    loanUsd: cents(loan),
    principalAndInterestUsd: cents(principalAndInterest),
    propertyTaxUsd: cents(propertyTax),
    insuranceUsd: cents(insurance),
    hoaUsd: cents(hoaMonthlyUsd),
    totalMonthlyUsd: cents(principalAndInterest + propertyTax + insurance + hoaMonthlyUsd),
  };
}
