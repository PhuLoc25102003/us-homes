import { describe, expect, it } from 'vitest';
import { hasTyped } from './home-draft';

const defaults = { status: 'active', type: 'single_family', city: '' } as const;

describe('hasTyped', () => {
  it('form trống thì không có gì để giữ, dù ô chưa gõ mang giá trị rỗng kiểu nào', () => {
    expect(hasTyped({ ...defaults }, defaults)).toBe(false);
    expect(
      hasTyped({ ...defaults, city: undefined, addressLine: '', priceUsd: Number.NaN }, defaults),
    ).toBe(false);
  });

  it('danh sách so theo nội dung', () => {
    const copied = { ...defaults, features: ['pool' as const] };
    expect(hasTyped({ ...defaults, features: [], rooms: [] }, defaults)).toBe(false);
    expect(hasTyped({ ...copied, features: ['pool'] }, copied)).toBe(false);
    expect(hasTyped({ ...copied, features: ['pool', 'deck'] }, copied)).toBe(true);
  });

  it('gõ chữ, đổi lựa chọn hoặc xoá giá trị có sẵn đều tính', () => {
    expect(hasTyped({ ...defaults, city: 'Austin' }, defaults)).toBe(true);
    expect(hasTyped({ ...defaults, type: 'condo' }, defaults)).toBe(true);
    expect(hasTyped({ ...defaults, city: '' }, { ...defaults, city: 'Austin' })).toBe(true);
  });
});
