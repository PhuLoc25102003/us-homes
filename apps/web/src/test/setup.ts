import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { createI18n } from '@/lib/i18n/config';
import en from '@/lib/i18n/locales/en/common.json';

// Component dùng `useTranslation` render được không cần bọc provider.
createI18n('en', en);

// jsdom không có matchMedia.
window.matchMedia = vi.fn().mockReturnValue({
  matches: false,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
});

// jsdom không có hai API này, còn Radix Popover và cmdk cần tới.
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => cleanup());
