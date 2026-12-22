import AxeBuilder from '@axe-core/playwright';
import { listingPath, type ListingPage } from '@homes/shared';
import { expect, test } from '@playwright/test';

/** Smoke test: các trang công khai render được và không có lỗi truy cập nghiêm trọng (axe). */
const PAGES = ['/', '/homes', '/es', '/sell', '/agents', '/privacy', '/login'];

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

test.describe('home page', () => {
  test('shows homes from the API and is cached (ISR)', async ({ page, request }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'View this home' })).toHaveAttribute(
      'href',
      /^\/homes\/ca\/san-jose\/123-willow-glen-way/,
    );
    await expect(page.getByRole('link', { name: 'See all 12 homes' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Newest homes' }).locator('article')).toHaveCount(
      3,
    );
    await expect(page.getByRole('link', { name: /Austin.*3 homes from \$540,000/ })).toBeVisible();
    expect((await request.get('/')).headers()['x-nextjs-cache']).toBe('HIT');
  });

  test('the sun moves by drag and by keyboard', async ({ page }) => {
    await page.goto('/');
    const slider = page.getByRole('slider', { name: 'Sun position' });
    const sun = page.getByTestId('sun');
    const box = (await sun.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 300, y, { steps: 5 });
    await page.mouse.up();
    const moved = (await sun.boundingBox())!;
    expect(moved.x - box.x).toBeCloseTo(300, -1);

    const before = Number(await slider.inputValue());
    await slider.press('ArrowLeft');
    expect(Number(await slider.inputValue())).toBeLessThan(before);
  });

  test('shows the agents and the licensed brokerage', async ({ page }) => {
    await page.goto('/');
    const agents = page.getByRole('region', { name: 'Our agents' });
    await expect(agents.getByRole('heading', { level: 3 })).toHaveCount(3);
    await expect(page.getByRole('contentinfo')).toContainText('Demo Realty, CA license DEMO-0001');
  });

  test('a homeowner can ask for a price, in Spanish too', async ({ page }) => {
    await page.goto('/es');
    const form = page.getByRole('region', { name: '¿En cuánto se vendería tu casa?' });
    await form.getByRole('button', { name: 'Pedir un precio' }).click();
    await expect(form.getByText('Escribe un teléfono de EE. UU. de 10 dígitos.')).toBeVisible();

    await form.getByLabel('Dirección de la casa').fill('12 Main St, San Jose, CA');
    await form.getByLabel('Número de teléfono').fill('(408) 555-0100');
    await form.getByRole('checkbox').check();
    await form.getByRole('button', { name: 'Pedir un precio' }).click();
    await expect(form.getByRole('status')).toContainText('Solicitud enviada');
  });

  test('dark mode passes axe', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const path of ['/', '/es', '/homes', '/sell', '/es/sell', '/agents', '/login']) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(extra).toBe(0);
    });
  }

  test('menu opens, closes with Escape and closes after navigating', async ({ page }) => {
    await page.goto('/');
    const buy = page.getByRole('link', { name: 'Buy' });
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(buy).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(buy).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await buy.click();
    await expect(page).toHaveURL(/\/homes$/);
    await expect(buy).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('home search form opens filtered results', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('textbox', { name: 'City', exact: true }).fill('Austin');
    await page.getByRole('combobox', { name: 'Max price' }).selectOption('750000');
    await page.getByRole('button', { name: 'Search homes' }).click();
    await expect(page).toHaveURL(/\/homes\?city=Austin&maxPrice=750000&beds=$/);
    expect(await page.content()).toContain('9 Mueller Loop');
    expect(await page.content()).not.toContain('2201 Barton Springs Rd');
  });
});
