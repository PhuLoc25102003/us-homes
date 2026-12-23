import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_SCRIPT, THEME_SCRIPT_HASH, toggleTheme } from './theme';

const root = document.documentElement;
const runScript = () => new Function(THEME_SCRIPT)();

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
});

describe('sáng tối', () => {
  it('mã băm trong CSP khớp với đoạn script', () => {
    const hash = createHash('sha256').update(THEME_SCRIPT).digest('base64');
    expect(THEME_SCRIPT_HASH).toBe(`sha256-${hash}`);
  });

  it('nhớ lựa chọn tối, về lại sáng thì thôi nhớ', async () => {
    await toggleTheme(root);
    expect(root.dataset.theme).toBe('dark');
    delete root.dataset.theme;
    runScript();
    expect(root.dataset.theme).toBe('dark');

    await toggleTheme(root);
    expect(root.dataset.theme).toBeUndefined();
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it('bỏ qua giá trị lạ trong bộ nhớ', () => {
    localStorage.setItem('theme', 'blue');
    runScript();
    expect(root.dataset.theme).toBeUndefined();
  });
});
