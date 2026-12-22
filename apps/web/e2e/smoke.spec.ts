import AxeBuilder from '@axe-core/playwright';
import { listingPath, type ListingPage } from '@homes/shared';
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

test('listing detail: canonical 200, wrong slug 308, unknown id 404', async ({ request }) => {
  const api = await request.get('http://localhost:4100/api/v1/listings?limit=1');
  const [listing] = ((await api.json()) as ListingPage).data;
  if (!listing) throw new Error('Seed data is missing');
  const path = listingPath(listing);
  const status = async (url: string) => (await request.get(url, { maxRedirects: 0 })).status();

  expect(await status(path)).toBe(200);
  expect(await status(path.replace(/[^/]+(\/[^/]+)$/, 'wrong-slug$1'))).toBe(308);
  expect(await status('/homes/ca/san-jose/nowhere-95112/does-not-exist')).toBe(404);
});

test('sitemap lists the seeded homes', async ({ request }) => {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('/homes/ca/san-jose/');
});

test('demo buyer can log in', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill('buyer@example.com');
  await page.locator('input[type="password"]').fill('Password-12345!');
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(/\/account\/saved$/);
});

test('public listing page is cached (ISR)', async ({ request }) => {
  const api = await request.get('http://localhost:4100/api/v1/listings?limit=1');
  const [listing] = ((await api.json()) as ListingPage).data;
  if (!listing) throw new Error('Seed data is missing');
  await request.get(listingPath(listing));
  const second = await request.get(listingPath(listing));
  expect(second.headers()['x-nextjs-cache']).toBe('HIT');
});

test('map view shows homes, opens a popup and passes axe', async ({ page }) => {
  // Kiểu bản đồ rỗng, để test không phụ thuộc máy chủ tile bên ngoài.
  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto('/homes?city=San+Jose');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(page).toHaveURL(/view=map/);
  const marker = page.getByRole('region', { name: 'Map of homes' }).getByRole('button', {
    name: /^\$/,
  });
  await marker.first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.maplibregl-popup a')).toHaveAttribute(
    'href',
    /\/homes\/ca\/san-jose/,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
});

test('typing in a filter keeps the text and updates the results', async ({ page }) => {
  await page.goto('/homes');
  const city = page.getByRole('textbox', { name: 'City' });
  await city.pressSequentially('Austin', { delay: 40 });
  await expect(page).toHaveURL(/city=Austin/);
  await expect(city).toHaveValue('Austin');
  await expect(page.locator('article').first()).toContainText('Austin, TX');
});

test('guest saving a home is asked to log in', async ({ page }) => {
  await page.goto('/homes');
  await page.getByRole('button', { name: 'Save home' }).first().click();
  await expect(page.getByText('Log in to save homes.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove from saved' })).toHaveCount(0);
});
