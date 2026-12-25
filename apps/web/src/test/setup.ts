import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { createI18n } from '@/lib/i18n/config';
import en from '@/lib/i18n/locales/en/common.json';
import { server } from './server';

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
// Không có gì cuộn trong jsdom, nên không báo phần tử nào là đã tới gần.
window.IntersectionObserver = class {
  readonly root = null;
  readonly rootMargin = '';
  readonly scrollMargin = '';
  readonly thresholds = [];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
};
Element.prototype.scrollIntoView = vi.fn();

// Test không ra mạng: request chưa khai báo thì báo lỗi.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());
