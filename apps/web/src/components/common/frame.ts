/** Khung của danh sách, bảng thông tin và từng phần của trang, tách hẳn khỏi nền. Không lồng khung trong khung. */
export const FRAME = 'overflow-clip rounded-xl border border-border bg-surface shadow-sm';
/** Khung có sẵn khoảng đệm cho một phần nội dung. */
export const PANEL = `${FRAME} p-4 sm:p-6`;
/** Ô nền của các trang công khai (trang nhà, `/sell`): bo lớn, không viền, không bóng. */
export const SHEET = 'rounded-2xl bg-surface p-5 sm:p-8';
/** Hàng tên cột ở đầu một bảng, nằm trong `FRAME`. */
export const TABLE_HEAD =
  'border-b border-border bg-surface-muted/50 px-4 py-2.5 text-small text-text-muted sm:px-5';
export const LIST_ROW = 'border-b border-border px-4 last:border-b-0 sm:px-5';
