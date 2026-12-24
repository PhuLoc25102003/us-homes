/**
 * Cột menu của khu làm việc đang thu gọn hay không. Nhớ bằng cookie chứ không phải `localStorage`: server đọc
 * được nên dựng đúng ngay, trang không giật lúc tải.
 */
export const NAV_COOKIE = 'account-nav';
const MINI = 'mini';
const YEAR_SECONDS = 31_536_000;

export const isMiniValue = (value: string | undefined) => value === MINI;

/** Chỉ gọi ở trình duyệt. */
export const readNavMini = () =>
  document.cookie.split('; ').some((pair) => pair === `${NAV_COOKIE}=${MINI}`);

export function rememberNavMini(isMini: boolean) {
  document.cookie = `${NAV_COOKIE}=${isMini ? MINI : ''}; path=/; max-age=${isMini ? YEAR_SECONDS : 0}; samesite=lax`;
}
