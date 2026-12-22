/**
 * Cờ bật tắt tính năng mà không phải deploy lại. Mặc định tắt, bật bằng biến `FEATURE_FLAGS` ở API.
 * `web`: trình duyệt được biết. `api`: chỉ API biết. Xoá cờ khi tính năng đã chạy ổn.
 */
const FLAG_AUDIENCE = {
  /** So sánh nhà cạnh nhau (issue #61). */
  compareHomes: 'web',
  /** Nhập nhà từ MLS (issue #52), chỉ bật khi đã có hợp đồng với MLS. */
  mlsImport: 'api',
} as const satisfies Record<string, 'web' | 'api'>;

type FlagAudience = typeof FLAG_AUDIENCE;
export type FeatureFlag = keyof FlagAudience;
export type WebFeatureFlag = {
  [Flag in FeatureFlag]: FlagAudience[Flag] extends 'web' ? Flag : never;
}[FeatureFlag];

export const FEATURE_FLAGS = Object.keys(FLAG_AUDIENCE) as [FeatureFlag, ...FeatureFlag[]];
export const WEB_FEATURE_FLAGS = FEATURE_FLAGS.filter(
  (flag): flag is WebFeatureFlag => FLAG_AUDIENCE[flag] === 'web',
);
