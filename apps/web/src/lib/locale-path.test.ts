import { describe, expect, it } from 'vitest';
import { localePath } from './locale-path';

describe('localePath', () => {
  it('tiếng Anh không có tiền tố', () => {
    expect(localePath('en', '/homes')).toBe('/homes');
    expect(localePath('en', '/')).toBe('/');
  });

  it('ngôn ngữ khác có tiền tố, trang chủ không thừa dấu gạch', () => {
    expect(localePath('es', '/homes')).toBe('/es/homes');
    expect(localePath('es', '/')).toBe('/es');
  });
});
