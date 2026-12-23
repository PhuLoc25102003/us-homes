import { decodeCursor } from './pagination';

export interface NameCursor {
  name: string;
  id: string;
}

/** Cursor của danh sách người xếp theo tên, rồi `id`. */
export const nameCursor = ({ displayName, id }: { displayName: string; id: string }) => ({
  name: displayName,
  id,
});

/** Cursor hỏng thì trả `null`, tức đọc lại từ đầu. */
export function readNameCursor(cursor?: string): NameCursor | null {
  const { name, id } = (cursor && decodeCursor(cursor)) || {};
  return typeof name === 'string' && typeof id === 'string' ? { name, id } : null;
}

/** Phần sau cursor, cho `where`. */
export const afterName = (after: NameCursor | null) =>
  after && {
    OR: [{ displayName: { gt: after.name } }, { displayName: after.name, id: { gt: after.id } }],
  };
