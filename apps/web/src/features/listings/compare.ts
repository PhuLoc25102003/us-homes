import { DEFAULT_LOAN, estimateMonthlyPayment, type ListingDetail } from '@homes/shared';
import { createParser, createSerializer } from 'nuqs/server';

export const MIN_COMPARED = 2;
export const MAX_COMPARED = 4;

const ID = /^\w{1,40}$/;

/** Các nhà đang so sánh, chỉ là id: `?homes=a,b`. Id trùng, sai dạng hoặc quá số tối đa thì bỏ. */
export const compareParser = createParser<string[]>({
  parse: (value) =>
    [...new Set(value.split(','))].filter((id) => ID.test(id)).slice(0, MAX_COMPARED),
  serialize: (ids) => ids.join(','),
  eq: (a, b) => a.join() === b.join(),
}).withDefault([]);

/** `serializeCompared(routes.compareHomes, { homes })`. */
export const serializeCompared = createSerializer({ homes: compareParser });

type PaymentFacts = Pick<ListingDetail, 'priceUsd' | 'propertyTaxYearlyUsd' | 'hoaMonthlyUsd'>;

/** Trả góp mỗi tháng với khoản vay giả định, gồm thuế và HOA nếu nhà có ghi. */
export const monthlyPayment = ({ priceUsd, propertyTaxYearlyUsd, hoaMonthlyUsd }: PaymentFacts) =>
  estimateMonthlyPayment({
    ...DEFAULT_LOAN,
    priceUsd,
    propertyTaxYearlyUsd: propertyTaxYearlyUsd ?? 0,
    hoaMonthlyUsd: hoaMonthlyUsd ?? 0,
  }).totalMonthlyUsd;

/** So bằng chữ khách nhìn thấy: hai số làm tròn ra giống nhau thì không in đậm. */
export const isDifferent = (values: (string | null)[]) => new Set(values).size > 1;
