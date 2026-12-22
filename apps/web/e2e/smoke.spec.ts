import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** Smoke test: các trang công khai render được và không có lỗi truy cập nghiêm trọng (axe). */
const PAGES = ['/', '/homes', '/es', '/privacy', '/login'];

for (const path of PAGES) {
  test(`${path} renders and passes axe`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('main#content')).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
  });
}

test('unknown path shows the styled 404', async ({ page }) => {
  const response = await page.goto('/this/does/not/exist-at-all/x');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('default locale has no /en prefix', async ({ page }) => {
  await page.goto('/en/homes');
  await expect(page).toHaveURL(/\/homes$/);
});
