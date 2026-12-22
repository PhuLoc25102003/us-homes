import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_SCRIPT, THEME_SCRIPT_HASH, toggleTheme } from './theme';

const root = document.documentElement;
const setSystem = (isDark: boolean) =>
  vi
    .mocked(window.matchMedia)
    .mockImplementation(
      (query) => ({ matches: query.includes('dark') && isDark }) as unknown as MediaQueryList,
    );
const runScript = () => new Function(THEME_SCRIPT)();

beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
  setSystem(false);
});

describe('sáng tối', () => {
  it('mã băm trong CSP khớp với đoạn script', () => {
    const hash = createHash('sha256').update(THEME_SCRIPT).digest('base64');
    expect(THEME_SCRIPT_HASH).toBe(`sha256-${hash}`);
  });

  it('nhớ lựa chọn khác với máy, về lại giống máy thì thôi nhớ', async () => {
    await toggleTheme(root);
    expect(root.dataset.theme).toBe('dark');
    delete root.dataset.theme;
    runScript();
    expect(root.dataset.theme).toBe('dark');

    await toggleTheme(root);
    expect(root.dataset.theme).toBeUndefined();
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it('máy đang tối thì bấm lần đầu ra sáng', async () => {
    setSystem(true);
    await toggleTheme(root);
    expect(root.dataset.theme).toBe('light');
  });

  it('bỏ qua giá trị lạ trong bộ nhớ', () => {
    localStorage.setItem('theme', 'blue');
    runScript();
    expect(root.dataset.theme).toBeUndefined();
  });
});
