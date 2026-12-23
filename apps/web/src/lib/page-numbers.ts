/**
 * Các số trang cần hiện: đầu, cuối và quanh trang đang xem. `null` là dấu ba chấm. Luôn cùng số ô
 * khi có nhiều trang, để nút không nhảy chỗ giữa hai lần bấm.
 */
export function pageNumbers(page: number, last: number): (number | null)[] {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, null, last];
  if (page >= last - 3) return [1, null, last - 4, last - 3, last - 2, last - 1, last];
  return [1, null, page - 1, page, page + 1, null, last];
}
