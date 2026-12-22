import { describe, expect, it } from 'vitest';
import { cursorPage, decodeCursor, encodeCursor, ok } from '../src/common/base/pagination';

describe('pagination helpers', () => {
  it('ok() wraps data in an envelope', () => {
    expect(ok({ id: 'a' })).toEqual({ data: { id: 'a' } });
  });

  it('encodeCursor and decodeCursor round-trip', () => {
    const value = { listedAt: '2026-01-01T00:00:00.000Z', id: 'abc' };
    expect(decodeCursor(encodeCursor(value))).toEqual(value);
  });

  it('decodeCursor rejects garbage and non-flat objects', () => {
    expect(decodeCursor('not-base64-json')).toBeNull();
    expect(decodeCursor(Buffer.from('[1,2]').toString('base64url'))).toBeNull();
    expect(decodeCursor(Buffer.from('{"a":{"b":1}}').toString('base64url'))).toBeNull();
  });

  it('cursorPage drops the extra row and sets nextCursor from the last kept row', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const page = cursorPage(rows, 2, (row) => ({ id: row.id }));
    expect(page.data).toEqual([{ id: 'a' }, { id: 'b' }]);
    expect(page.meta.limit).toBe(2);
    expect(decodeCursor(page.meta.nextCursor ?? '')).toEqual({ id: 'b' });
  });

  it('cursorPage returns a null cursor on the last page', () => {
    const page = cursorPage([{ id: 'a' }], 2, (row) => ({ id: row.id }));
    expect(page.meta.nextCursor).toBeNull();
  });
});
