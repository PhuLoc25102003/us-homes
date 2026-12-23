import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Trang không có lỗi accessibility nghiêm trọng. */
export async function expectAccessible(page: Page) {
  // Trang đang làm mới dữ liệu thì Next gỡ thẻ tiêu đề cũ rồi mới gắn thẻ mới.
  await expect(page).toHaveTitle(/./);
  // Đo màu khi chuyển động đã dừng: thông báo đang mờ dần thì luôn thiếu tương phản. Bỏ qua chuyển
  // động chạy mãi như khung chờ, và chuyển động theo vị trí cuộn vì nó không tự kết thúc.
  await page.evaluate(async () => {
    const ending = document
      .getAnimations()
      .filter(
        ({ effect, timeline }) =>
          timeline === document.timeline && effect?.getComputedTiming().endTime !== Infinity,
      );
    await Promise.allSettled(ending.map((animation) => animation.finished));
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
}
