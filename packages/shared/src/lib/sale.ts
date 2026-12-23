/** Mức điền sẵn khi chủ nhà chưa nhập số của mình. Phí agent luôn thương lượng được, không có mức chuẩn. */
export const DEFAULT_SALE = { agentFeesPct: 5, closingPct: 2 } as const;

export interface SaleChoice {
  priceUsd: number;
  /** Tiền còn nợ trên căn nhà. */
  owedUsd: number;
  /** Phần trăm trên giá bán, gồm cả phần trả cho agent của người mua nếu có. */
  agentFeesPct: number;
  /** Thuế chuyển nhượng, bảo hiểm quyền sở hữu, phí thủ tục, phần trăm trên giá bán. */
  closingPct: number;
  /** Sửa chữa trước khi bán hoặc tiền bớt cho người mua. */
  repairsUsd: number;
}

export interface SaleEstimate {
  agentFeesUsd: number;
  closingUsd: number;
  /** Âm nghĩa là bán xong vẫn phải bù thêm. */
  takeHomeUsd: number;
}

const MAX_PCT = 100;

/** Bán nhà xong chủ nhà cầm về bao nhiêu. Chỉ là ước tính, chưa trừ thuế trên tiền lời. */
export function estimateSale(choice: SaleChoice): SaleEstimate {
  const { priceUsd, owedUsd, agentFeesPct, closingPct, repairsUsd } = choice;
  if (
    !Object.values(choice).every((amount) => amount >= 0) ||
    priceUsd === 0 ||
    agentFeesPct > MAX_PCT ||
    closingPct > MAX_PCT
  ) {
    throw new RangeError('Invalid sale input');
  }
  // Làm tròn từng khoản để các dòng cộng lại đúng bằng tổng.
  const agentFeesUsd = Math.round((priceUsd * agentFeesPct) / 100);
  const closingUsd = Math.round((priceUsd * closingPct) / 100);
  return {
    agentFeesUsd,
    closingUsd,
    takeHomeUsd: priceUsd - owedUsd - agentFeesUsd - closingUsd - repairsUsd,
  };
}
