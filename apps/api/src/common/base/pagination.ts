import type { CursorMeta } from '@homes/shared';

export const ok = <T>(data: T) => ({ data });

/** Cursor là JSON gọn mã hoá base64url, client coi như chuỗi mờ. */
export function encodeCursor(value: Record<string, string | number>): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function decodeCursor(cursor: string): Record<string, string | number> | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const valid = Object.values(parsed).every(
      (v) => typeof v === 'string' || typeof v === 'number',
    );
    return valid ? (parsed as Record<string, string | number>) : null;
  } catch {
    return null;
  }
}

/** Điều kiện `where` cho danh sách mới nhất trước, đọc cursor của `newestPage`. */
export function olderThan(cursor?: string) {
  const { t, id } = (cursor && decodeCursor(cursor)) || {};
  const at = new Date(typeof t === 'string' ? t : NaN);
  if (Number.isNaN(at.getTime()) || typeof id !== 'string') return {};
  return { OR: [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: id } }] };
}

/** `cursorPage` cho danh sách xếp theo `createdAt`, rồi `id`, giảm dần. */
export function newestPage<T extends { id: string; createdAt: Date }>(rows: T[], limit: number) {
  return cursorPage(rows, limit, ({ id, createdAt }) => ({ t: createdAt.toISOString(), id }));
}

/**
 * Cắt trang theo cursor: repository lấy `limit + 1` bản ghi, bản ghi thừa chỉ để biết còn trang sau.
 * `cursorOf` tạo cursor từ bản ghi cuối của trang.
 */
export function cursorPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (last: T) => Record<string, string | number>,
): { data: T[]; meta: CursorMeta } {
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  const nextCursor = rows.length > limit && last ? encodeCursor(cursorOf(last)) : null;
  return { data, meta: { nextCursor, limit } };
}
