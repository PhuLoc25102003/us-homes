import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Trang không có lỗi accessibility nghiêm trọng. */
export async function expectAccessible(page: Page) {
  // Trang đang làm mới dữ liệu thì Next gỡ thẻ tiêu đề cũ rồi mới gắn thẻ mới.
  await expect(page).toHaveTitle(/./);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
}
