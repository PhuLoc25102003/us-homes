/**
 * Cột thông tin cạnh cuộc trò chuyện đang ẩn hay không. Nhớ bằng cookie như cột menu: server đọc được nên
 * dựng đúng ngay, trang không giật lúc tải.
 */
export const SIDE_COOKIE = 'side-panel';
const HIDDEN = 'hidden';
const YEAR_SECONDS = 31_536_000;

export const isSideHiddenValue = (value: string | undefined) => value === HIDDEN;

/** Chỉ gọi ở trình duyệt. */
export const readSideHidden = () =>
  document.cookie.split('; ').some((pair) => pair === `${SIDE_COOKIE}=${HIDDEN}`);

export function rememberSideHidden(isHidden: boolean) {
  document.cookie = `${SIDE_COOKIE}=${isHidden ? HIDDEN : ''}; path=/; max-age=${isHidden ? YEAR_SECONDS : 0}; samesite=lax`;
}
