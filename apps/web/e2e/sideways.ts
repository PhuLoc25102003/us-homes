import type { Page } from '@playwright/test';

/**
 * Trang cuộn ngang được bao nhiêu px, 0 là không tràn. Cuộn thật rồi đo, thay vì so bề rộng trang với cửa sổ:
 * cửa sổ còn gồm cả chỗ của thanh cuộn dọc. Thử cả hai phía vì trang tiếng Ả Rập cuộn về bên trái.
 */
export const sidewaysScroll = (page: Page) =>
  page.evaluate(() => {
    const { scrollX: x, scrollY: y } = window;
    const reach = (left: number) => {
      window.scrollTo({ left, top: y, behavior: 'instant' });
      return Math.abs(window.scrollX);
    };
    const farthest = Math.max(reach(-10_000), reach(10_000));
    window.scrollTo({ left: x, top: y, behavior: 'instant' });
    return farthest;
  });
