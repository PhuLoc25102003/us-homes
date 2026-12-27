import { describe, expect, it } from 'vitest';
import { windowCenter } from './area-photos';

describe('windowCenter', () => {
  it('giữ chỗ đáng xem nhất, nhưng ô không bao giờ lòi ra ngoài ảnh', () => {
    expect(windowCenter({ src: '', at: 0.28 }, 4)).toBe(0.28);
    expect(windowCenter({ src: '', at: 0.28 }, 2)).toBeCloseTo(0.28);
    expect(windowCenter({ src: '', at: 0.05 }, 4)).toBe(0.125);
    expect(windowCenter({ src: '', at: 1 }, 2)).toBe(0.75);
    expect(windowCenter({ src: '' }, 3)).toBe(0.5);
  });
});
