import AxeBuilder from '@axe-core/playwright';
import { listingPath, type ListingPage } from '@homes/shared';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from './a11y';
import { codeFromMail, linkFromMail, logIn, logOut, signUp } from './mail';
import { sidewaysScroll } from './sideways';
import { totp } from './totp';

/** Kiểu bản đồ rỗng, để test không phụ thuộc máy chủ tile bên ngoài. */
const stubTiles = (page: Page) =>
  page.route('https://tiles.openfreemap.org/**', (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );

/** Chờ các chuyển động lúc mở trang chạy xong, bỏ qua chuyển động gắn với tay cuộn. */
const settle = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.timeline === document.timeline)
        .map((animation) => animation.finished.catch(() => undefined)),
    ).then(() => undefined),
  );

const pickPlace = async (page: Page, text: string) => {
  const place = page.getByRole('combobox', { name: 'City, state or ZIP' });
  // Chữ gõ trước khi JS gắn xong thì không có gợi ý.
  await expect(async () => {
    await place.fill('');
    await place.fill(text);
    await expect(page.getByRole('option').first()).toBeVisible({ timeout: 500 });
  }).toPass();
  await place.press('Enter');
  // Bảng gợi ý mờ dần rồi mới gỡ; số nhà trong đó trùng chữ với kết quả.
  await expect(page.getByRole('option')).toHaveCount(0);
};

/** Smoke test: các trang công khai render được và không có lỗi truy cập nghiêm trọng (axe). */
const PAGES = [
  '/',
  '/homes',
  '/es',
  '/zh',
  '/tl',
  '/vi',
  '/ar',
  '/ar/homes',
  '/fr',
  '/ko',
  '/sell',
  '/agents',
  '/areas',
  '/privacy',
  '/login',
  '/signup',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
];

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
  expect((await page.goto('/es/no/existe/x/y'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await expect(page).toHaveURL(/\/es$/);
});

test('default locale has no /en prefix', async ({ page }) => {
  await page.goto('/en/homes');
  await expect(page).toHaveURL(/\/homes$/);
});

test('a shared link shows a picture', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const image = /property="og:image" content="([^"]+)"/.exec(html)?.[1];
  expect(image).toContain('/images/share.jpg');
  const response = await request.get(new URL(image ?? '').pathname);
  expect(response.headers()['content-type']).toBe('image/jpeg');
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
  const text = async (path: string) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/xml');
    return response.text();
  };
  const index = await text('/sitemap.xml');
  expect(index).toContain('/sitemaps/pages.xml');
  expect(index).toContain('/sitemaps/homes-0.xml');
  expect(await text('/sitemaps/homes-0.xml')).toContain('/homes/ca/san-jose/');
  const pages = await text('/sitemaps/pages.xml');
  expect(pages).toContain('/es/tx/austin<');
  expect(pages).toContain('/agents/sample-agent-');
  for (const file of ['homes-9.xml', 'other.xml']) {
    expect((await request.get(`/sitemaps/${file}`)).status()).toBe(404);
  }
});

test('city and ZIP pages link to each other, pass axe and unknown ZIPs are not indexed', async ({
  page,
  request,
}) => {
  await page.goto('/ca/san-jose');
  await page
    .getByRole('navigation', { name: 'Homes by ZIP code' })
    .getByRole('link', { name: /95125/ })
    .click();
  await expect(page).toHaveURL(/\/ca\/san-jose\/95125$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Homes for sale in San Jose, CA 95125',
  );
  await expect(page.locator('main article')).toHaveCount(1);
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => /serious|critical/.test(v.impact ?? '')).map((v) => v.id),
  ).toEqual([]);
  await page.getByRole('link', { name: 'All homes in San Jose, CA' }).click();
  await expect(page).toHaveURL(/\/ca\/san-jose$/);

  expect(await (await request.get('/ca/san-jose/99999')).text()).toContain('noindex');
  expect((await request.get('/ca/san-jose/not-a-zip')).status()).toBe(404);
});

test('demo buyer can log in', async ({ page }) => {
  await page.goto('/login');
  await logIn(page, 'buyer@example.com', 'Password-12345!');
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
  await stubTiles(page);
  await page.goto('/homes?city=San+Jose');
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

test('a card shows more photos without leaving the list, and a map tag closes on a second press', async ({
  page,
}) => {
  await stubTiles(page);
  await page.goto('/homes?city=San+Jose');
  await settle(page);
  const card = page.locator('article').first();
  const photo = card.getByRole('img', { name: /^Photo of/ });
  const first = await photo.getAttribute('src');
  await card.getByRole('button', { name: 'Next photo' }).click();
  await expect(card.getByText(/^2 of \d$/)).toBeAttached();
  await expect(photo).not.toHaveAttribute('src', first!);
  await card.getByRole('button', { name: 'Previous photo' }).click();
  await expect(photo).toHaveAttribute('src', first!);
  await expect(page).toHaveURL(/\/homes\?city=San/);

  const tag = page
    .getByRole('region', { name: 'Map of homes' })
    .getByRole('button', { name: /Open house$/ });
  const popup = page.locator('.maplibregl-popup');
  await tag.click();
  await expect(popup).toBeVisible();
  await expect(tag).toHaveAttribute('aria-expanded', 'true');
  await tag.click();
  await expect(popup).toHaveCount(0);
});

test('a page is fetched ahead only when the visitor shows interest in its link', async ({
  page,
}) => {
  await stubTiles(page);
  const fetched: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.searchParams.has('_rsc')) fetched.push(url.pathname);
  });
  await page.goto('/homes');
  const link = page.getByRole('article').first().getByRole('link');
  await expect(link).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(fetched).toEqual([]);
  await link.hover();
  const path = await link.getAttribute('href');
  await expect.poll(() => new Set(fetched)).toEqual(new Set([path]));
});

test('map shows a dot for every nearby home and searches the area in view', async ({ page }) => {
  await stubTiles(page);
  await page.goto('/homes?view=map');
  const map = page.locator('div').and(page.getByRole('region', { name: 'Map of homes' }));
  // Cả nước: nhà cùng thành phố đứng sát nhau, vẫn đủ 12 căn chứ không gộp lại.
  const homes = map.getByRole('button', { name: /^\$/ });
  await expect(homes).toHaveCount(12);
  await expect(homes.filter({ hasText: '$' })).toHaveCount(0);
  await map.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(page).toHaveURL(/bbox=/);
  await expect(page.getByText(/\d homes? in this map area/)).toBeVisible();

  // Kéo sang nơi không có nhà: bản đồ còn đó để kéo về.
  const box = (await map.first().boundingBox())!;
  for (let i = 0; i < 2; i += 1) {
    await page.mouse.move(box.x + 60, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 60, box.y + 200, { steps: 6 });
    await page.mouse.up();
  }
  await expect(page.getByText('No homes in this map area.')).toBeVisible();
  await expect(map.first()).toBeVisible();

  // Tìm theo thành phố thì bỏ khung bản đồ, kể cả khi bản đồ còn đang trôi.
  await pickPlace(page, 'Austin');
  await expect(page).toHaveURL(/city=Austin/);
  await expect(page).not.toHaveURL(/bbox=/);
  await expect(page.getByRole('main').getByText('3 homes', { exact: true })).toBeVisible();

  // Phóng bản đồ thì vẫn chỉ tìm trong thành phố, tới khi khách chọn tìm rộng hơn.
  await map.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(page).toHaveURL(/city=Austin.*bbox=/);
  await map.getByRole('button', { name: /^Search outside Austin/ }).click();
  await expect(page).not.toHaveURL(/city=/);
  await map.getByRole('button', { name: 'Re-center map' }).click();
  await expect(page).not.toHaveURL(/bbox=/);
  await expect(page.getByRole('main').getByText('12 homes', { exact: true })).toBeVisible();
});

test('the map can be hidden on a computer, and takes the whole screen on a phone', async ({
  page,
}) => {
  await stubTiles(page);
  await page.goto('/homes');
  const map = page.getByRole('region', { name: 'Map of homes' }).first();
  await expect(map).toBeVisible();
  // Đang cuộn giữa danh sách: đổi số cột xong vẫn thấy đúng căn đang xem.
  const last = page.locator('article').last();
  await last.evaluate((card) => card.scrollIntoView({ block: 'center' }));
  await expect(page.getByRole('button', { name: 'Hide map' })).toBeInViewport();
  await expect(page.getByRole('combobox', { name: 'Sort' })).toBeInViewport();
  await page.getByRole('button', { name: 'Hide map' }).click();
  await expect(map).toBeHidden();
  await settle(page);
  await expect(last).toBeInViewport();
  await page.getByRole('button', { name: 'Show map' }).click();
  await expect(map).toBeVisible();

  await page.setViewportSize({ width: 360, height: 740 });
  await expect(map).toBeHidden();
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(map).toBeVisible();
  await expect(page.locator('article').first()).toBeHidden();
  await settle(page);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(page.locator('article').first()).toBeVisible();
});

test('listing detail shows similar homes in the same city', async ({ page, request }) => {
  const api = await request.get('http://localhost:4100/api/v1/listings?limit=1&city=Austin');
  const [listing] = ((await api.json()) as ListingPage).data;
  if (!listing) throw new Error('Seed data is missing');
  await page.goto(listingPath(listing));
  const similar = page.getByRole('region', { name: 'Similar homes in Austin' });
  await expect(similar.locator('article')).toHaveCount(2);
  await expect(similar).not.toContainText(listing.addressLine);
});

test('password can be shown and hidden', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('ann@example.com');
  await page.getByRole('main').getByRole('button', { name: 'Continue', exact: true }).click();
  const password = page.getByLabel('Password', { exact: true });
  await password.fill('secret');
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
});

test('place search understands a city, a state and a ZIP code', async ({ page }) => {
  await page.goto('/homes');
  const cards = page.locator('article');
  await pickPlace(page, 'aus');
  await expect(page).toHaveURL(/city=Austin&state=TX$/);
  await expect(cards.first()).toContainText('Austin, TX');
  await pickPlace(page, 'florida');
  await expect(page).toHaveURL(/state=FL$/);
  await expect(cards.first()).toContainText('Miami, FL');
  await pickPlace(page, '95125');
  await expect(page).toHaveURL(/zip=95125$/);
  await expect(cards.first()).toContainText('CA 95125');
});

test('filters show what is applied, pass axe when open and can be cleared', async ({ page }) => {
  await page.goto('/homes');
  await page.getByRole('button', { name: 'Price' }).click();
  const max = page.getByRole('slider', { name: 'Max price' });
  const thumb = (await max.boundingBox())!;
  await page.mouse.move(thumb.x + 12, thumb.y + 12);
  await page.mouse.down();
  await page.mouse.move(thumb.x - 100, thumb.y + 12, { steps: 8 });
  await expect(page).not.toHaveURL(/maxPrice/);
  await page.mouse.up();
  await expect(page).toHaveURL(/maxPrice=\d+/);
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Price: Up to \$/ })).toBeFocused();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('main').getByText('12 homes', { exact: true })).toBeVisible();
});

test('on a phone one button opens every filter', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/homes?beds=3');
  await settle(page);
  await expect(page.getByRole('button', { name: 'Price', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Filters 1' }).click();
  const dialog = page.getByRole('dialog', { name: 'Filters' });
  await dialog.getByRole('textbox', { name: 'Min price' }).fill('700000');
  await expect(page).toHaveURL(/minPrice=700000/);
  await expectAccessible(page);
  await dialog.getByRole('button', { name: /^Show \d+ homes?$/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Filters 2' })).toBeFocused();
  await page.getByRole('button', { name: 'Filters 2' }).click();
  // Nút đóng còn trong tầm tay cả khi đã cuộn xuống.
  await dialog.evaluate((box) => box.scrollTo(0, box.scrollHeight));
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
});

test('on a phone the map stays in place whether the area has homes or not', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const map = page.locator('div').and(page.getByRole('region', { name: 'Map of homes' }));
  const topOf = async () => (await map.boundingBox())!.y;
  await page.goto('/homes?view=map');
  await expect(map.getByText('12 homes', { exact: true })).toBeVisible();
  const top = await topOf();
  // Danh sách bị che thì không dựng, để kéo bản đồ không giật.
  await expect(page.getByRole('main').getByRole('article')).toHaveCount(0);
  await page.goto('/homes?view=map&bbox=-85,55,-78,62');
  await expect(map.getByText('No homes in this map area.')).toBeVisible();
  expect(await topOf()).toBe(top);
  await expectAccessible(page);
  await map.getByRole('button', { name: 'Re-center map' }).click();
  await expect(map.getByText('12 homes', { exact: true })).toBeVisible();
});

test('switching to dark keeps the phone menu whole', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Dark mode' }).click();
  // Header mà thành lớp riêng trong lúc đổi màu thì nó nằm đè lên menu.
  await expect(page.locator('html')).toHaveAttribute('data-theme-changing', '');
  expect(
    await page
      .locator('header')
      .first()
      .evaluate((el) => getComputedStyle(el).viewTransitionName),
  ).toBe('none');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Close menu' })).toBeVisible();
});

test('a visitor writes to an agent from the agent page', async ({ page }) => {
  await page.goto('/agents');
  await page.getByRole('main').getByRole('link', { name: 'Demo Agent' }).first().click();
  await settle(page);
  await page.getByRole('button', { name: 'Message Demo Agent' }).click();
  const dialog = page.getByRole('dialog', { name: 'Message Demo Agent' });
  await dialog.getByLabel('Your name').fill('Ann Lee');
  await dialog.getByLabel('Email').fill('ann@example.com');
  await dialog.getByRole('button', { name: 'Send message' }).click();
  await expect(dialog.getByText('Choose the home you are asking about.')).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole('combobox').first().click();
  await page.getByRole('option').nth(1).click();
  await dialog.getByRole('button', { name: 'Send message' }).click();
  await expect(dialog.getByText('Message sent.')).toBeVisible();
});

test('more filters narrow the list, and an empty search says which filter to remove', async ({
  page,
}) => {
  await page.goto('/homes?state=TX');
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByLabel('Min square feet').fill('9000');
  await expect(page).toHaveURL(/minSqft=9000/);
  await page.getByLabel('Words in the description').fill('KITCHEN');
  await expect(page).toHaveURL(/keyword=KITCHEN/);
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Filters 2' })).toBeFocused();
  await page.getByRole('button', { name: /^Remove filter: 9,000\+ sqft \(\d+ homes?\)$/ }).click();
  await expect(page).not.toHaveURL(/minSqft/);
  await expect(page.locator('article').first()).toContainText('TX');
});

test('a visitor signs up, confirms the email and resets a forgotten password', async ({ page }) => {
  await page.goto('/login');
  await page.locator('main').getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await page.getByLabel('Email', { exact: true }).fill('ann@example.com');
  await page.getByRole('main').getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Enter your name.')).toBeVisible();

  const email = `signup-${Date.now()}@example.com`;
  await signUp(page, email, 'a-new-test-password');
  await page.context().clearCookies();

  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('main').getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send link' }).click();
  await expect(page.getByText(/a link is on its way/)).toBeVisible();
  const link = await linkFromMail(page, email, 'Reset your password');
  expect(link).toContain('/reset-password?token=');
  await page.goto(link);
  await page.getByLabel('New password').fill('short');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Use at least 12 characters.')).toBeVisible();
  await page.getByLabel('New password').fill('another-test-password');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText(/Your password is changed/)).toBeVisible();

  await page.goto('/login');
  await logIn(page, email, 'a-new-test-password');
  await expect(page.getByText('Incorrect email or password.')).toBeVisible();
  await logIn(page, email, 'another-test-password');
  await expect(page).toHaveURL(/\/account\/saved$/);
});

test('two-step login is turned on, asked for at login, and a backup code works once', async ({
  page,
}) => {
  const email = `two-step-${Date.now()}@example.com`;
  const password = 'a-new-test-password';
  await signUp(page, email, password);
  await page.goto('/account/settings');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.locator('main input[type="password"]').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Incorrect password.')).toBeVisible();
  await page.locator('main input[type="password"]').fill(password);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
  await expectAccessible(page);
  const secret = await page.locator('main code').innerText();
  await page.getByLabel('Code').fill(totp(secret));
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByRole('heading', { name: 'Save your backup codes' })).toBeVisible();
  const backupCode = await page
    .locator('main li')
    .filter({ hasText: /^\w{5}-\w{5}$/ })
    .first()
    .innerText();
  await page.getByRole('button', { name: 'I saved them' }).click();
  await expect(page.getByText('Two-step login is on.')).toBeVisible();

  await logOut(page);
  await expect(page).toHaveURL(/localhost:3100\/$/);
  const enterPassword = async () => {
    await page.goto('/login');
    await logIn(page, email, password);
    await expect(page).toHaveURL(/\/two-factor$/);
  };
  await enterPassword();
  await expectAccessible(page);
  await page.getByLabel('Code').fill('000000');
  await page.locator('main button[type="submit"]').click();
  await expect(page.getByText(/This code is not right/)).toBeVisible();
  await page.getByLabel('Code').fill(totp(secret));
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(/\/account\/saved$/);

  await page.context().clearCookies();
  await enterPassword();
  await page.getByLabel('Code').fill(backupCode);
  await page.locator('main button[type="submit"]').click();
  await expect(page).toHaveURL(/\/account\/saved$/);
});

test('an unconfirmed account cannot log in and gets a new link', async ({ page }) => {
  const email = `unconfirmed-${Date.now()}@example.com`;
  await page.goto('/signup');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('main').getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Your name').fill('Ann Lee');
  await page.getByLabel('Password', { exact: true }).fill('a-new-test-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(/^Check your email/)).toBeVisible();
  await page.goto('/login');
  await logIn(page, email, 'a-new-test-password');
  await expect(page.getByText(/^Confirm your email first/)).toBeVisible();
  await page.goto('/verify-email?token=forged');
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByText(/invalid or has expired/)).toBeVisible();
});

test('guest saving a home is asked to log in', async ({ page }) => {
  await page.goto('/homes');
  await page.getByRole('button', { name: 'Save home' }).first().click();
  await expect(page.getByRole('dialog').getByText('Log in to save homes.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove from saved' })).toHaveCount(0);
});

/** Tim đổi ngay khi bấm; trang sau do server dựng, nên chờ lưu xong mới mở. */
const saveResponse = (page: Page) =>
  page.waitForResponse(
    (response) => response.url().includes('/saved-homes/') && response.request().method() === 'PUT',
  );

test('a buyer saves a search, opens it again and removes it', async ({ page }) => {
  const saveSearch = page.getByRole('button', { name: 'Save search' });
  await page.goto('/homes');
  await expect(page.getByRole('main').getByText('12 homes', { exact: true })).toBeVisible();
  await expect(saveSearch).toHaveCount(0);
  await page.goto('/homes?city=Austin&state=TX&beds=2');
  await saveSearch.click();
  await expect(page.getByText('Log in to save searches.')).toBeVisible();

  // Tài khoản mới: lần chạy trước hỏng giữa chừng cũng không để lại tìm kiếm đã lưu.
  await signUp(page, `searches-${Date.now()}@example.com`, 'a-new-test-password');
  await page.goto('/homes?city=Austin&state=TX&beds=2');
  await saveSearch.click();
  await expect(page.getByText(/^Search saved/)).toBeVisible();

  const homeSaved = saveResponse(page);
  await page.getByRole('button', { name: 'Save home' }).first().click();
  await expect(page.getByRole('button', { name: 'Remove from saved' })).toHaveCount(1);
  expect((await homeSaved).ok()).toBe(true);
  await page.goto('/account/saved');
  const searches = page.getByRole('region', { name: 'Saved searches' });
  await expect(searches.getByRole('listitem')).toHaveCount(1);
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => /serious|critical/.test(v.impact ?? '')).map((v) => v.id),
  ).toEqual([]);
  const emailMe = searches.getByRole('button', {
    name: 'Email me new homes: Austin, TX · 2+ beds',
  });
  await expect(emailMe).toHaveAttribute('aria-pressed', 'false');
  await emailMe.click();
  await expect(page.getByText(/^We will email you when new homes appear/)).toBeVisible();
  await page.getByRole('button', { name: 'Email me price cuts', pressed: false }).click();
  await expect(page.getByText(/^We will email you when a saved home costs less/)).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Price cut emails on', pressed: true }),
  ).toBeVisible();
  await expect(
    searches.getByRole('button', { name: 'Emails on: Austin, TX · 2+ beds', pressed: true }),
  ).toBeVisible();
  await expectAccessible(page);
  await searches.getByRole('link', { name: 'Austin, TX · 2+ beds' }).click();
  await expect(page).toHaveURL(/\/homes\?state=TX&city=Austin&beds=2$/);

  await page.goto('/account/saved');
  await searches.getByRole('button', { name: 'Remove search: Austin, TX · 2+ beds' }).click();
  await expect(searches.getByText(/^No saved searches yet/)).toBeVisible();
});

test('two people share their saved homes with a link, then stop', async ({ page, browser }) => {
  const saveNth = async (who: Page, index: number) => {
    const homeSaved = saveResponse(who);
    await who.getByRole('article').nth(index).getByRole('button', { name: 'Save home' }).click();
    expect((await homeSaved).ok()).toBe(true);
  };
  const stamp = Date.now();
  await signUp(page, `together-a-${stamp}@example.com`, 'a-new-test-password');
  await page.goto('/homes');
  await saveNth(page, 0);
  await saveNth(page, 1);
  await page.goto('/account/saved');
  await page.getByRole('link', { name: 'Search with someone' }).click();
  await page.getByRole('button', { name: 'Make an invite link' }).click();
  const link = await page.getByLabel('Invite link').inputValue();
  expect(link).toContain('/account/saved/together?token=');
  await expectAccessible(page);

  // Người nhận chưa đăng nhập: đăng nhập xong thì quay lại đúng lời mời.
  const context = await browser.newContext();
  const other = await context.newPage();
  const email = `together-b-${stamp}@example.com`;
  await signUp(other, email, 'a-new-test-password');
  await other.goto('/homes');
  await saveNth(other, 1);
  await context.clearCookies();
  await other.goto(link);
  await other.getByRole('button', { name: 'Log in', exact: true }).last().click();
  const dialog = other.getByRole('dialog');
  const another = dialog.getByRole('button', { name: /another account/i });
  const emailField = dialog.getByLabel('Email', { exact: true });
  // Nội dung hộp tải riêng nên tới sau tiêu đề.
  await expect(another.or(emailField)).toBeVisible();
  if (await another.isVisible()) await another.click();
  await emailField.fill(email);
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click();
  await other.getByLabel('Password', { exact: true }).fill('a-new-test-password');
  await other.getByRole('main').getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(other).toHaveURL(link);
  await expect(
    other.getByRole('heading', { name: 'Search for a home with Ann Lee' }),
  ).toBeVisible();
  await expectAccessible(other);
  await other.getByRole('button', { name: 'Search together' }).click();
  await expect(other).toHaveURL(/\/account\/saved\/together$/);

  // Căn cả hai cùng lưu đứng đầu. Bấm tim ở căn còn lại là đồng ý.
  const cards = other
    .getByRole('main')
    .getByRole('listitem')
    .filter({ has: other.locator('article') });
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText('You all saved this');
  await expect(cards.nth(1)).toContainText('Saved by Ann Lee');
  await expectAccessible(other);
  await cards.nth(1).getByRole('button', { name: 'Save home' }).click();
  await expect(cards.nth(1)).toContainText('You all saved this');

  await other.getByRole('button', { name: 'Leave' }).click();
  await other.getByRole('button', { name: 'Stop sharing' }).click();
  await expect(other.getByRole('heading', { name: 'Buying with someone?' })).toBeVisible();
  await page.goto(link);
  await expect(page.getByText(/expired or was already used/)).toBeVisible();
  await page.goto('/account/saved/together');
  await expect(page.getByRole('heading', { name: 'Nobody has joined yet' })).toBeVisible();
  await context.close();
});

test('a buyer writes a note and compares saved homes', async ({ page }) => {
  await signUp(page, `compare-${Date.now()}@example.com`, 'a-new-test-password');
  await page.goto('/homes');
  for (const count of [1, 2, 3]) {
    const homeSaved = saveResponse(page);
    await page.getByRole('button', { name: 'Save home' }).first().click();
    await expect(page.getByRole('button', { name: 'Remove from saved' })).toHaveCount(count);
    expect((await homeSaved).ok()).toBe(true);
  }
  await page.goto('/account/saved');
  const cards = page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ has: page.locator('article') });
  await expect(cards).toHaveCount(3);

  // Ghi chú, điểm và danh sách kiểm tra chung một hộp, mở ngay trên trang. Bấm là lưu, bấm lại là bỏ.
  const notes = page.getByRole('dialog', { name: 'Notes', exact: true });
  await cards.nth(0).getByRole('button', { name: 'Add notes' }).click();
  await expect(page).toHaveURL(/\/account\/saved\?notes=\w+$/);
  await expect(notes.getByLabel('Your note')).toBeFocused();
  // Ghi chú dài thì cuộn bên trong ô, không đẩy phần bên dưới đi.
  const noteBox = notes.getByLabel('Your note');
  // `offsetHeight` không đổi theo hiệu ứng phóng to lúc hộp thoại mở ra.
  const noteHeight = () => noteBox.evaluate((box: HTMLElement) => box.offsetHeight);
  const emptyHeight = await noteHeight();
  await noteBox.fill('line\n'.repeat(30));
  expect(await noteHeight()).toBe(emptyHeight);
  await noteBox.fill('');
  await page.keyboard.type(`Quiet street, small yard ${'x'.repeat(200)}`);
  const mark = (item: string, name: string) =>
    notes.getByRole('group', { name: item }).getByRole('button', { name });
  await notes.getByRole('radio', { name: '4' }).check({ force: true });
  await mark('Roof and gutters', 'Good').click();
  await mark('Water pressure', 'Problem').click();
  await mark('Parking', 'Good').click();
  await mark('Parking', 'Good').click();
  await expect(notes.getByText('2 of 15 checked')).toBeVisible();
  await expect(notes.getByRole('status')).toHaveText(/^Saved/);
  await settle(page);
  await expectAccessible(page);

  // Tải lại thì hộp vẫn mở với đúng điều đã ghi.
  await page.reload();
  await expect(notes.getByLabel('Your note')).toHaveValue(/^Quiet street, small yard/);
  await expect(notes.getByRole('radio', { name: '4' })).toBeChecked();
  await expect(mark('Water pressure', 'Problem')).toHaveAttribute('aria-pressed', 'true');
  await expect(mark('Parking', 'Good')).toHaveAttribute('aria-pressed', 'false');
  await notes.getByRole('button', { name: 'Done' }).click();
  await expect(notes).toBeHidden();
  await expect(page).toHaveURL(/\/account\/saved$/);

  // Thẻ tóm tắt điều đã ghi. Chữ dài không có dấu cách cũng không tràn ra ngoài thẻ.
  const written = cards.nth(0).getByRole('button', { name: /4 of 5, 1 problem.*Quiet street/ });
  await expect(written).toBeVisible();
  const inside = await cards.nth(0).evaluate((card) => {
    const edge = card.getBoundingClientRect().right;
    return [...card.querySelectorAll('button span')].every(
      (part) => part.getBoundingClientRect().right <= edge,
    );
  });
  expect(inside).toBe(true);
  const heights = await cards
    .locator('article')
    .evaluateAll((all) => all.map((card) => Math.round(card.getBoundingClientRect().height)));
  expect(new Set(heights).size).toBe(1);

  const bar = page.getByRole('region', { name: 'Compare homes' });
  await expect(bar).toBeHidden();
  await cards.nth(0).getByLabel('Compare').check({ force: true });
  await expect(bar).toContainText('Choose one more home');
  await cards.nth(1).getByLabel('Compare').check({ force: true });
  await cards.nth(2).getByLabel('Compare').check({ force: true });
  await expect(page).toHaveURL(/\?homes=\w+,\w+,\w+$/);
  await settle(page);
  await expectAccessible(page);
  await bar.getByRole('link', { name: 'Compare homes' }).click();

  await expect(page).toHaveURL(/\/account\/saved\/compare\?homes=\w+,\w+,\w+$/);
  const table = page.getByRole('table');
  await expect(table.getByRole('columnheader')).toHaveCount(3);
  await expect(table.getByRole('row', { name: /^Your note/ })).toContainText('Quiet street');
  await expect(table.getByRole('row', { name: /^Your rating/ })).toContainText('4 of 5');
  await expect(table.getByRole('row', { name: /^Problems you found/ })).toContainText(
    'Water pressure',
  );
  const price = table.getByRole('row', { name: /^Price/ }).first();
  await expect(price.getByText('$689,000')).toContainText('(best)');
  await expect(price).toContainText('+$431,000');

  // Chọn điều quan trọng thì có căn hợp nhất, kèm điểm thua, và nằm trên URL.
  const answer = page.getByRole('main').getByRole('status');
  await expect(answer).toContainText('Choose one or more');
  await page.getByRole('checkbox', { name: 'Lower payment' }).check({ force: true });
  await expect(answer).toContainText('410 S 1st St Unit 12 fits best');
  await expect(answer).toContainText('123 Willow Glen Way has more space');
  await expect(page).toHaveURL(/by=cost/);
  await page.reload();
  await expect(answer).toContainText('410 S 1st St Unit 12 fits best');
  // Ảnh còn đang về thì ô chọn xê dịch, bấm sẽ trượt.
  await settle(page);
  await page.getByRole('checkbox', { name: 'Lower payment' }).uncheck({ force: true });
  await page.getByRole('checkbox', { name: 'More space' }).check({ force: true });
  await expect(answer).toContainText('123 Willow Glen Way fits best');
  await settle(page);
  await expectAccessible(page);

  // Màn hẹp: bảng cuộn ngang trong khung, cột tên đứng yên, trang không tràn.
  await page.setViewportSize({ width: 360, height: 740 });
  const name = table.getByRole('rowheader', { name: 'Price', exact: true });
  const before = await name.boundingBox();
  await page.getByRole('region', { name: '3 homes side by side' }).evaluate((box) => {
    box.scrollLeft = 200;
  });
  expect((await name.boundingBox())?.x).toBe(before?.x);
  expect(await sidewaysScroll(page)).toBe(0);

  await table
    .getByRole('button', { name: /^Stop comparing/ })
    .first()
    .click();
  await expect(table.getByRole('columnheader')).toHaveCount(2);
  await expect(table.getByRole('button', { name: /^Stop comparing/ })).toHaveCount(0);
  await page.goto('/account/saved/compare?homes=nope');
  await expect(page.getByRole('heading', { name: 'Choose at least two homes' })).toBeVisible();
});

test.describe('home page', () => {
  test('shows homes from the API and is cached (ISR)', async ({ page, request }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Find a home you will love' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'See all 12 homes' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Newest homes' }).locator('article')).toHaveCount(
      5,
    );
    await expect(page.getByRole('link', { name: /Austin.*3 homes from \$540,000/ })).toBeVisible();
    // Bản cache quá 60 giây thì lần đầu trả `STALE` và dựng lại ở nền, xong mới là `HIT`.
    await expect.poll(async () => (await request.get('/')).headers()['x-nextjs-cache']).toBe('HIT');
  });

  test('a framed home opens at the top of the page, swaps back, and leads to its page', async ({
    page,
  }) => {
    await page.goto('/');
    const frames = page
      .getByRole('list', { name: 'Homes for sale' })
      .getByRole('button', { name: /^Show / });
    const first = page.getByRole('button', { name: 'Back to the first photo' });
    const link = page.getByRole('link', { name: 'See this home' });
    const count = await frames.count();
    expect(count).toBeGreaterThan(1);
    const name = (await frames.first().getAttribute('aria-label'))!;
    // Bấm trước khi JS gắn xong thì không có tác dụng.
    await expect(async () => {
      await frames.first().press('Enter');
      await expect(link).toBeVisible({ timeout: 1500 });
    }).toPass();
    // Ảnh phòng khách về nằm trong khung vừa bấm, và con trỏ bàn phím vẫn ở đó.
    await expect(first).toBeFocused();
    await expect(frames).toHaveCount(count - 1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await settle(page);
    const { violations } = await new AxeBuilder({ page }).include('main').analyze();
    expect(
      violations.filter((v) => /serious|critical/.test(v.impact ?? '')).map((v) => v.id),
    ).toEqual([]);

    await first.press('Enter');
    await expect(link).toBeHidden();
    await expect(frames.first()).toHaveAttribute('aria-label', name);

    await frames.first().click();
    await link.click();
    await expect(page).toHaveURL(/\/homes\/\w+/);
    const street = name.replace('Show ', '').split(',')[0]!;
    await expect(page.getByRole('heading', { level: 1 })).toContainText(street);
  });

  test('shows the agents and the licensed brokerage', async ({ page }) => {
    await page.goto('/');
    const agents = page.getByRole('region', { name: 'Talk to a local agent' });
    await expect(agents.getByRole('heading', { level: 3 })).toHaveCount(3);
    await expect(page.getByRole('contentinfo')).toContainText('Demo Realty, CA license DEMO-0001');
  });

  test('an agent card opens a page of their own with their homes', async ({ page, request }) => {
    await page.goto('/agents');
    await page.getByRole('link', { name: 'Demo Agent' }).click();
    await expect(page).toHaveURL(/\/agents\/demo-agent-\w+$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Demo Agent' })).toBeVisible();
    const homes = page.getByRole('region', { name: 'Homes listed by Demo Agent' });
    await expect(homes.locator('article').first()).toBeVisible();
    // Tên thành phố ở đầu trang dẫn tới phần nhà của thành phố đó.
    await page.locator('main header').getByRole('link', { name: 'Miami' }).click();
    await expect(homes.getByRole('region', { name: 'Miami, FL' })).toBeInViewport();
    await settle(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
    const url = new URL(page.url()).pathname;
    await homes.locator('article a').first().click();
    await page.getByRole('link', { name: /^Listed by Demo Agent/ }).click();
    await expect(page).toHaveURL(url);
    // Tên cũ trong URL dẫn về URL mới, id lạ là 404.
    const old = await request.get(url.replace('demo-agent', 'old-name'), { maxRedirects: 0 });
    expect(old.status()).toBe(308);
    expect((await request.get('/agents/nobody-abc123')).status()).toBe(404);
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
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
  });
});

test('the photo flies back to its card after pressing Back', async ({ page }) => {
  await page.goto('/');
  const card = page.getByRole('region', { name: 'Newest homes' }).getByRole('article').first();
  // Trỏ trước để Playwright cuộn xong rồi mới đo.
  await card.getByRole('link').hover();
  const before = await card.boundingBox();
  await card.getByRole('link').click();
  await expect(page).toHaveURL(/\/homes\/\w+/);
  await settle(page);

  // Ảnh lớn chưa tải xong thì không có gì để bay về; máy CI tải chậm hơn.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLImageElement>('main img:not([alt=""])')].some(
          (image) => image.naturalWidth > 0 && image.getBoundingClientRect().top < 100,
        ),
      ),
    )
    .toBe(true);

  // Bản sao của ảnh sống dưới nửa giây, nên ghi lại lúc nó xuất hiện.
  await page.evaluate(() => {
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes) {
        const isPane = [...addedNodes].some(
          (node) => node instanceof HTMLElement && node.style.clipPath.startsWith('inset('),
        );
        if (isPane) document.documentElement.dataset.flew = '';
      }
    }).observe(document.body, { childList: true });
  });
  await page.goBack();
  await expect(page.locator('html[data-flew]')).toBeAttached();
  await expect(page.locator('body > [style*="clip-path"]')).toHaveCount(0);
  await expect(card.locator('[data-home-photo]')).toHaveCSS('opacity', '1');
  expect(Math.abs((await card.boundingBox())!.y - before!.y)).toBeLessThan(4);
});

test('home search suggests places, and Enter without a choice searches everywhere', async ({
  page,
}) => {
  await page.goto('/');
  const place = page.getByRole('search').getByRole('combobox', { name: 'City, state or ZIP' });
  const austin = page.getByRole('option', { name: 'Austin, TX' });
  await expect(async () => {
    await place.fill('');
    await place.fill('aus');
    await expect(austin).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(page.getByRole('option')).toHaveText([/Austin, TX/, 'Search in aus']);
  await place.press('Enter');
  await expect(place).toHaveValue('Austin, TX');
  await expect(austin).toBeHidden();

  await page.getByRole('button', { name: 'Clear place' }).click();
  await expect(place).toBeFocused();
  await expect(place).toHaveValue('');
  await place.press('ArrowDown');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await place.press('Enter');
  await expect(page).toHaveURL(/\/homes$/);

  await page.goto('/');
  await place.click();
  await austin.click();
  await page.getByRole('button', { name: 'Search homes' }).click();
  await expect(page).toHaveURL(/\/homes\?city=Austin%2C\+TX$/);
  await expect(page.getByRole('main').getByText('3 homes', { exact: true })).toBeVisible();
});

test('the place field on the search page is one box you type in', async ({ page }) => {
  await page.goto('/homes');
  const place = page.getByRole('combobox', { name: 'City, state or ZIP' });
  await pickPlace(page, 'TX');
  await expect(page).toHaveURL(/state=TX/);
  await expect(place).toHaveValue('Texas');

  await place.click();
  await expect(page.getByRole('option')).toHaveCount(4);
  await expect(page.locator('input:visible')).toHaveCount(1);
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter((v) => /serious|critical/.test(v.impact ?? '')).map((v) => v.id),
  ).toEqual([]);
  await page.getByRole('option', { name: 'Miami, FL' }).click();
  await expect(page).toHaveURL(/city=Miami/);
  await expect(place).toHaveValue('Miami, FL');

  // Bỏ dở thì ô nói đúng nơi đang tìm.
  await place.fill('sea');
  await page.getByRole('heading', { level: 1 }).click();
  await expect(place).toHaveValue('Miami, FL');
  await page.getByRole('button', { name: 'Clear place' }).click();
  await expect(page).not.toHaveURL(/city=/);
  await expect(page.getByRole('main').getByText('12 homes', { exact: true })).toBeVisible();
});

test('select lists open in place, work by keyboard and pass axe', async ({ page }) => {
  await page.goto('/');
  const price = page.getByRole('combobox', { name: 'Max price' });
  // Phím bấm trước khi JS gắn xong thì không có tác dụng.
  await expect(async () => {
    await price.press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible({ timeout: 500 });
  }).toPass();
  for (const name of ['Any', '$500,000', '$750,000']) {
    await expect(page.getByRole('option', { name })).toBeFocused();
    await page.keyboard.press(name === '$750,000' ? 'Enter' : 'ArrowDown');
  }
  await expect(price).toHaveText('$750,000');
  await expect(price).toBeFocused();
  await page.getByRole('button', { name: 'Search homes' }).click();
  await expect(page).toHaveURL(/\/homes\?maxPrice=750000$/);

  const sort = page.getByRole('combobox', { name: 'Sort' });
  // Mở danh sách thì phần còn lại ẩn với trình đọc màn hình, nên tìm tiêu đề bằng CSS.
  const title = page.locator('h1');
  // Khung chờ cũng có tiêu đề; đợi trang thật thay nó.
  await expect(page.getByRole('main').getByRole('article').first()).toBeVisible();
  await expect(title).toHaveCount(1);
  await settle(page);
  const before = await title.boundingBox();
  await sort.click();
  await expect(page.getByRole('option', { selected: true })).toBeVisible();
  expect(await title.boundingBox()).toEqual(before);
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).include('[role=listbox]').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('buttons stay readable while the pointer is over them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark']) {
    await page.goto('/login');
    await page.evaluate((value) => localStorage.setItem('theme', value), theme);
    await page.reload();
    for (const name of [
      'Continue with Google',
      'Continue with Apple',
      'Continue',
      'Log in with a passkey',
    ]) {
      const main = page.getByRole('main');
      // Google và Apple là link, hai nút kia là nút.
      const button = main.getByRole('button', { name, exact: true });
      await ((await button.count()) ? button : main.getByRole('link', { name })).hover();
      const { violations } = await new AxeBuilder({ page }).withRules('color-contrast').analyze();
      expect(violations, `${name}, ${theme}`).toEqual([]);
    }
  }
});

test('the header stays in view while scrolling, and is solid over the content', async ({
  page,
}) => {
  const header = page.getByRole('banner');
  for (const path of ['/', '/homes', '/privacy']) {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 500 });
      await page.goto(path);
      await page.evaluate(() => window.scrollTo(0, 400));
      await expect.poll(() => header.evaluate((el) => el.getBoundingClientRect().top)).toBe(0);
      await expect(header).toHaveCSS('background-color', 'rgb(7, 26, 23)');
    }
  }
});

for (const path of ['/', '/login']) {
  test(`theme choice on ${path} is kept after a reload and passes axe`, async ({ page }) => {
    const blocked: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) blocked.push(message.text());
    });
    const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.goto(path);
    const light = await background();
    await page.getByRole('button', { name: 'Switch between light and dark' }).click();
    await expect.poll(background).not.toBe(light);
    const dark = await background();
    await page.reload();
    expect(await background()).toBe(dark);
    expect(blocked).toEqual([]);

    await settle(page);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, serious.map((v) => v.id).join(', ')).toEqual([]);
  });
}

test('Google and Apple are offered on both pages, and a failed sign-in is explained', async ({
  page,
}) => {
  await page.goto('/es/signup');
  for (const name of ['google', 'apple']) {
    await expect(
      page.getByRole('link', { name: new RegExp(`Continuar con ${name}`, 'i') }),
    ).toHaveAttribute('href', new RegExp(`/api/v1/auth/oauth/${name}\\?locale=es$`));
  }
  await page.goto('/login?error=email_in_use');
  await expect(page.getByText('Log in with your password below.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
  await page.goto('/login?error=<b>x</b>');
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
});

test.describe('reduced motion', () => {
  test('nothing moves on its own', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const moving = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((animation) => Number(animation.effect?.getComputedTiming().duration) > 1).length,
    );
    expect(moving).toBe(0);
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const path of [
    '/',
    '/es',
    '/homes',
    '/sell',
    '/es/sell',
    '/agents',
    '/areas',
    '/login',
    '/es/signup',
    '/es/verify-email',
    '/es/forgot-password',
    '/es/reset-password',
    '/es/homes?beds=3&maxPrice=1500000',
    '/tl',
    '/tl/sell',
    '/tl/signup',
    '/tl/homes?beds=3&maxPrice=1500000',
    '/vi',
    '/vi/homes',
    '/ar',
    '/ar/sell',
    '/ar/areas',
    '/ar/signup',
    '/ar/homes?beds=3&maxPrice=1500000',
    '/zh',
    '/fr',
    '/fr/sell',
    '/fr/signup',
    '/fr/homes?beds=3&maxPrice=1500000',
    '/ko/homes',
  ]) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await page.goto(path);
      expect(await sidewaysScroll(page)).toBe(0);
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
    await page
      .getByRole('search')
      .getByRole('combobox', { name: 'City, state or ZIP' })
      .fill('Austin, TX');
    await page.getByRole('combobox', { name: 'Max price' }).selectOption('750000');
    await page.getByRole('button', { name: 'Search homes' }).click();
    await expect(page).toHaveURL(/\/homes\?city=Austin%2C\+TX&maxPrice=750000&beds=$/);
    // Danh sách tới sau khung trang.
    await expect.poll(() => page.content()).toContain('9 Mueller Loop');
    expect(await page.content()).not.toContain('2201 Barton Springs Rd');
  });
});

test('a passkey is added, logs in without a password, and stops working once removed', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Chỉ Chromium có máy giữ passkey giả lập');
  const email = `passkey-${Date.now()}@example.com`;
  const password = 'a-new-test-password';
  await signUp(page, email, password);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
    },
  });

  await page.goto('/account/settings');
  await expect(page.getByText('You have no passkeys yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await page.locator('main input[type="password"]').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await expect(page.getByText('Incorrect password.')).toBeVisible();
  await page.locator('main input[type="password"]').fill(password);
  await page.getByRole('button', { name: 'Create passkey' }).click();
  await expect(page.getByText('Passkey added.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove Passkey' })).toBeVisible();
  await settle(page);
  await expectAccessible(page);
  await linkFromMail(page, email, 'A passkey was added');

  const logInWithPasskey = async () => {
    await page.context().clearCookies();
    await page.goto('/login');
    await page.getByRole('button', { name: 'Log in with a passkey' }).click();
  };
  await logInWithPasskey();
  await expect(page).toHaveURL(/\/account\/saved$/);
  await page.goto('/account/settings');
  await page.getByRole('button', { name: 'Remove Passkey' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('Passkey removed.')).toBeVisible();
  await expect(page.getByText('You have no passkeys yet.')).toBeVisible();

  await logInWithPasskey();
  await expect(page.getByText(/That passkey did not work/)).toBeVisible();
});

test('the page that stops emails explains a link that does not work', async ({ page }) => {
  await page.goto('/unsubscribe?token=not-a-real-token');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Stop these emails' }).click();
  await expect(page.getByText(/^This link did not work/)).toBeVisible();

  await page.goto('/unsubscribe?token=not-a-real-token&from=prices');
  await expect(page.getByRole('heading', { name: 'Stop emails about price cuts' })).toBeVisible();
  await page.getByRole('button', { name: 'Stop these emails' }).click();
  await expect(page.getByText(/turn emails off in your saved homes/)).toBeVisible();
});

test('log in asks for the email first, keeps it on sign up, and leaves Back alone', async ({
  page,
}) => {
  await page.goto('/sell');
  await page.goto('/login');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await settle(page);
  await main.getByRole('button', { name: 'Continue' }).click();
  await expect(main.getByText('Enter a full email address')).toBeVisible();
  const email = main.getByLabel('Email', { exact: true });
  await expect(email).toBeFocused();
  await email.fill('ann@example.com');
  await email.press('Enter');
  await expect(main.getByLabel('Password', { exact: true })).toBeFocused();
  await main.getByRole('button', { name: 'Email me a code instead' }).click();
  await expect(main.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await expect(main.getByText('ann@example.com')).toBeVisible();
  await expect(main.getByLabel('Code')).toBeFocused();
  await settle(page);
  await expectAccessible(page);
  await main.getByRole('button', { name: 'Continue with password' }).click();
  await expect(main.getByLabel('Password', { exact: true })).toBeFocused();
  await expect(email).not.toBeEditable();
  await expectAccessible(page);
  await main.getByRole('button', { name: 'Edit email' }).click();
  await expect(email).toBeFocused();

  await main.getByRole('link', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(main.getByRole('heading', { name: 'Sign up' })).toBeVisible();
  await expect(email).toHaveValue('ann@example.com');
  await main.getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(email).toHaveValue('ann@example.com');
  await settle(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/sell$/);
});

test('the log in dialog keeps the page, asks for the password or a code elsewhere, and comes back', async ({
  page,
}) => {
  const address = `dialog-${Date.now()}@example.com`;
  await signUp(page, address, 'a-new-test-password');
  await page.context().clearCookies();
  // Máy chưa nhớ tài khoản nào.
  await page.evaluate(() => localStorage.removeItem('accounts'));
  await page.goto('/homes?city=Austin&state=TX');
  const opener = page.getByRole('banner').getByRole('link', { name: 'Log in' });
  const dialog = page.getByRole('dialog');
  const email = dialog.getByLabel('Email', { exact: true });
  await opener.click();
  await expect(email).toBeFocused();
  await settle(page);
  await expectAccessible(page);
  await expect(dialog.getByRole('link', { name: 'Continue with Google' })).toBeVisible();
  await expect(dialog.locator('input[type="password"]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();

  // Đổi qua lại không mất email, không đổi trang.
  await opener.click();
  await dialog.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(dialog.getByText('Enter a full email address')).toBeVisible();
  await email.fill(address);
  await dialog.getByRole('button', { name: 'Sign up' }).click();
  await expect(dialog.getByRole('heading', { name: 'Sign up' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(email).toHaveValue(address);
  await expect(page).toHaveURL(/\/homes\?city=Austin/);

  // Trang có mã và mật khẩu phải tải hẳn, vì chỉ khi đó mới có CSP nonce.
  const loaded = page.waitForResponse((response) => response.url().endsWith('/login?step=2'));
  await email.press('Enter');
  const response = await loaded;
  expect(response.request().isNavigationRequest()).toBe(true);
  expect(response.headers()['content-security-policy']).toContain("'nonce-");
  const main = page.getByRole('main');
  const password = main.getByLabel('Password', { exact: true });
  await expect(password).toBeFocused();
  await expect(main.getByLabel('Email', { exact: true })).toHaveValue(address);
  await main.getByRole('button', { name: 'Email me a code instead' }).click();
  const code = main.getByLabel('Code');
  await expect(code).toBeFocused();
  await expect(main.getByText(address)).toBeVisible();
  const sent = await codeFromMail(page, address);
  await code.fill(sent === '000000' ? '111111' : '000000');
  await code.press('Enter');
  await expect(main.getByText(/^This code is wrong or has expired/)).toBeVisible();
  await code.fill(sent);
  await code.press('Enter');
  await expect(page).toHaveURL(/\/homes\?city=Austin&state=TX$/);

  // Đăng xuất phải hỏi lại, và trả con trỏ về nút đã mở menu.
  const menu = page.getByRole('button', { name: 'Your account menu' });
  await menu.click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Log out' }).click();
  const question = page.getByRole('alertdialog', { name: 'Log out?' });
  await expect(question).toContainText(address);
  await expectAccessible(page);
  await question.getByRole('button', { name: 'Stay logged in' }).click();
  await expect(question).toHaveCount(0);
  await expect(menu).toBeFocused();
  await logOut(page);

  // Lần sau chỉ cần chọn tài khoản, và bỏ nhớ được.
  await opener.click();
  await expect(dialog.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await settle(page);
  await expectAccessible(page);
  await dialog.getByRole('button', { name: new RegExp(`^Ann Lee.*${address}`) }).click();
  await expect(password).toBeFocused();
  await expect(main.getByLabel('Email', { exact: true })).toHaveValue(address);
  await page.goto('/homes');
  await opener.click();
  await dialog.getByRole('button', { name: `Remove ${address} from this device` }).click();
  await expect(dialog.getByRole('heading', { name: 'Log in' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('accounts'))).toBe('[]');
});

test('the dialog opens from the phone menu, and reloading step two starts over', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/es');
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('link', { name: 'Crear cuenta' }).click();
  const dialog = page.getByRole('dialog', { name: 'Crear cuenta' });
  await expect(dialog.getByRole('link', { name: 'Continuar con Google' })).toBeInViewport();
  await expect(dialog.getByRole('button', { name: 'Cerrar' })).toBeInViewport();
  await dialog.getByLabel('Correo electrónico').fill('ann@example.com');
  await dialog.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page).toHaveURL(/\/es\/signup\?step=2$/);
  await expect(page.getByLabel('Tu nombre')).toBeFocused();
  await page.reload();
  await expect(page.getByRole('main').getByRole('heading', { name: 'Crear cuenta' })).toBeVisible();
  await expect(page.getByLabel('Correo electrónico')).toBeEditable();
});

test('every city with homes is listed by state and opens its own page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('banner').getByRole('link', { name: 'Areas' }).click();
  await expect(page).toHaveURL(/\/areas$/);
  await expect(page.getByRole('heading', { level: 2, name: 'Texas' })).toBeVisible();
  await expectAccessible(page);
  // Rê tới nơi nào thì ảnh lớn đổi sang nơi đó.
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Miami/ })
    .hover();
  await expect(page.locator('[data-area-stage] [data-area-photo="/fl/miami"]')).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('link', { name: /^Austin/ })
    .click();
  await expect(page).toHaveURL(/\/tx\/austin$/);
});

test('on a phone the contact button stays in reach until the form is on screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/homes');
  await page.getByRole('main').getByRole('listitem').getByRole('link').first().click();
  const contact = page.getByRole('link', { name: 'Contact the agent' });
  await expect(contact).toBeInViewport();
  await contact.click();
  await expect(page.getByLabel('Your name')).toBeInViewport();
});

test('all photos open full screen, move with the keyboard and return focus', async ({ page }) => {
  await page.goto('/homes');
  await page.getByRole('main').getByRole('listitem').getByRole('link').first().click();
  const open = page.getByRole('button', { name: /^See all \d+ photos$/ });
  await settle(page);
  // Mũi tên trên ảnh lớn đổi ảnh ngay trong trang.
  await page.getByRole('main').getByRole('button', { name: 'Next photo' }).first().click();
  await expect(page.getByText(/^2 of \d+$/).first()).toBeAttached();
  await page.getByRole('main').getByRole('button', { name: 'Previous photo' }).first().click();
  await expect(page.getByText(/^1 of \d+$/).first()).toBeAttached();
  // Bấm một khung nhỏ thì ảnh đó phủ đầu trang, địa chỉ lui đi để thấy trọn ảnh.
  const frames = page.getByRole('list', { name: /^Photos of / });
  await frames.getByRole('button', { name: /^Photo 3 of / }).click();
  await expect(page.getByText(/^3 of \d+$/).first()).toBeAttached();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('opacity', '0');
  await frames.getByRole('button', { name: /^Photo 1 of / }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('opacity', '1');
  await open.click();
  const viewer = page.getByRole('dialog');
  await expect(viewer.getByText(/^1 of \d+$/)).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('ArrowRight');
  await expect(viewer.getByText(/^2 of \d+$/)).toBeVisible();
  await viewer.getByRole('button', { name: 'Previous photo' }).click();
  await expect(viewer.getByText(/^1 of \d+$/)).toBeVisible();
  // Bấm một ảnh trong lưới thì nhảy tới ảnh đó; mũi tên ở ảnh đầu quay về ảnh cuối.
  await viewer.getByRole('listitem').nth(2).getByRole('button').click();
  await expect(viewer.getByText(/^3 of \d+$/)).toBeVisible();
  await viewer.getByRole('listitem').first().getByRole('button').click();
  await expect(viewer.getByText(/^1 of \d+$/)).toBeVisible();
  await viewer.getByRole('button', { name: 'Previous photo' }).click();
  await expect(viewer.getByRole('listitem').last().getByRole('button')).toHaveAttribute(
    'aria-current',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(open).toBeFocused();
});

test('a buyer searches by monthly cost and the home page agrees', async ({ page }) => {
  await page.goto('/homes');
  await settle(page);
  // Màn 1280 px: điều kiện này nằm trong hộp "Filters".
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByLabel(/^Most you want to pay per month/).fill('6000');
  await page.getByLabel(/^Down payment/).fill('90000');
  await expect(page).toHaveURL(/maxMonthly=6000&downUsd=90000/);
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Up to \$6,000\/mo, \$90K down/ })).toBeVisible();

  const cards = page.getByRole('main').getByRole('article');
  await expect(cards.first().getByText(/^About \$/)).toBeVisible();
  const costs = await cards.getByText(/^About \$/).allTextContents();
  expect(costs).toHaveLength(await cards.count());
  const amounts = costs.map((text) => Number(text.replace(/\D/g, '')));
  expect(Math.max(...amounts)).toBeLessThanOrEqual(6000);

  await cards.first().getByRole('link').click();
  const cost = page.getByRole('region', { name: 'What this home really costs' });
  await expect(cost.getByLabel('Down payment ($)')).toHaveValue('90,000');
  const monthly = `$${amounts[0]!.toLocaleString('en-US')}`;
  await expect(cost.getByText(monthly, { exact: true }).first()).toBeVisible();
  await expectAccessible(page);
});

test('the home page of a listing shows facts, a map on scroll and directions', async ({ page }) => {
  await stubTiles(page);
  await page.goto('/homes');
  await page.getByRole('main').getByRole('listitem').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Home facts' })).toBeVisible();
  await expect(page.getByText('Price per sqft')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Map of homes' })).toHaveCount(0);
  await page.getByRole('heading', { name: 'Location' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('region', { name: 'Map of homes' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /^Get directions/ })).toHaveAttribute(
    'href',
    /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/,
  );
  await page.getByRole('checkbox', { name: 'I want to see this home' }).check();
  await expect(page.getByLabel('Day')).not.toHaveValue('');
  await expectAccessible(page);
  await page.getByLabel('Your name').fill('Ann Lee');
  await page.getByLabel('Email').fill('ann@example.com');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Message sent.')).toBeVisible();
});

test('switching the language keeps the theme and the filters', async ({ page }) => {
  // Máy để tối vẫn thấy sáng trước; khách chọn tối thì giữ tối khi đổi ngôn ngữ.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/homes?beds=2');
  const html = page.locator('html');
  await expect(html).toHaveCSS('color-scheme', 'light');
  await page.getByRole('button', { name: 'Switch between light and dark' }).click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Language: English' }).click();
  // Cờ chỉ để nhìn: đủ 7 cờ, còn tên link vẫn chỉ là tên ngôn ngữ.
  await expect(page.getByRole('dialog', { name: 'Language' }).locator('li svg.w-6')).toHaveCount(8);
  await page.getByRole('link', { name: 'Español', exact: true }).click();
  await expect(html).toHaveAttribute('lang', 'es');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page).toHaveURL(/\/es\/homes\?beds=2$/);
  await page.getByRole('button', { name: 'Idioma: Español' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'English' }).click();
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('Arabic reads from right to left and the language can be changed on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/ar/homes?beds=2');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'فتح القائمة' }).click();
  await page.locator('summary').filter({ hasText: 'العربية' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: '中文' }).click();
  await expect(page).toHaveURL(/\/zh\/homes\?beds=2$/);
  await expect(html).toHaveAttribute('lang', 'zh');
  await expect(html).toHaveAttribute('dir', 'ltr');
});

test('a seller sees what they could take home, even when it is not enough', async ({ page }) => {
  await page.goto('/sell');
  const sale = page.getByRole('region', { name: 'What you could take home' });
  await sale.getByLabel('Sale price ($)').fill('$500,000');
  await sale.getByLabel('What you still owe on it ($)').fill('200000');
  await expect(sale).toContainText('$265,000');
  await expectAccessible(page);
  await sale.getByLabel('What you still owe on it ($)').fill('490000');
  await expect(sale).toContainText('You would need to add about$25,000');
});

test('a visitor sees homes they looked at and asks a ready question', async ({ page }) => {
  await page.goto('/homes');
  const main = page.getByRole('main');
  const card = main.getByRole('article').filter({ hasText: '88 Almaden Ct' });
  await card.getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1, name: /88 Almaden Ct/ })).toBeVisible();
  await page.getByRole('textbox', { name: 'Message' }).fill('Hello.');
  const questions = page.getByRole('group', { name: 'Quick questions' });
  await questions.getByRole('button', { name: 'Still for sale?' }).click();
  await questions.getByRole('button', { name: 'Still for sale?' }).click();
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue(
    'Hello.\nIs this home still for sale?',
  );

  await page.goto('/');
  const recent = page.getByRole('region', { name: 'Homes you looked at' });
  await expect(recent.getByRole('article')).toContainText('88 Almaden Ct');
  await recent.getByRole('article').hover();
  await expectAccessible(page);
  await recent.getByRole('button', { name: 'Clear list' }).click();
  await expect(recent).toBeHidden();

  await page.goto('/homes');
  await expect(card).toBeVisible();
  await expect(card.getByText('Viewed')).toBeHidden();
});

test('someone already logged in never sees the log in and sign up forms', async ({ page }) => {
  const email = `signed-in-${Date.now()}@example.com`;
  await signUp(page, email, 'a-new-test-password');
  for (const path of ['/login', '/signup', '/login?step=2']) {
    await page.goto(path);
    await expect(page).toHaveURL(/localhost:3100\/account\/saved$/);
  }
  await page.goto('/vi/signup');
  await expect(page).toHaveURL(/\/vi\/account\/saved$/);

  // Vừa đăng nhập xong mà bấm Back cũng không gặp lại form.
  await page.context().clearCookies();
  await page.goto('/sell');
  await page.goto('/login');
  await logIn(page, email, 'a-new-test-password');
  await expect(page).toHaveURL(/\/account\/saved$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/sell$/);
});

test('a home can be saved and a city opened from the landing page', async ({ page }) => {
  await page.goto('/');
  const homes = page.getByRole('region', { name: 'Newest homes' });
  await expect(async () => {
    await homes.getByRole('button', { name: 'Save home' }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  const areas = page.getByRole('region', { name: 'Browse by area' });
  const seattle = areas.getByRole('link', { name: /^Seattle/ });
  // Rê tới một nơi thì ảnh nơi đó mở ra phủ cả dải; chưa rê tới thì ảnh chưa tải.
  const photo = areas.locator('[data-area-photo="/wa/seattle"]');
  await expect(photo).toBeHidden();
  await seattle.hover();
  await expect(photo).toBeVisible();
  // Đưa chuột lên ảnh thì vẫn là nơi đó, và bấm vào ảnh cũng mở nơi đó.
  await expect(photo).toHaveCSS('z-index', '3');
  await seattle.click();
  await expect(page).toHaveURL(/\/wa\/seattle$/);
});

test.describe('homes picked for the visitor', () => {
  // Máy của khách ở miền Đông nước Mỹ; trong dữ liệu mẫu chỉ có Miami cùng múi giờ.
  test.use({ timezoneId: 'America/New_York' });

  const picksOf = (page: Page) => page.getByRole('region', { name: 'Homes picked for you' });
  const heightOf = async (page: Page) => (await picksOf(page).boundingBox())!.height;
  const openArea = (page: Page) =>
    picksOf(page).getByRole('button', { name: 'Change area' }).click();
  const useLocation = async (page: Page) => {
    await openArea(page);
    await page.getByRole('button', { name: 'Use my location' }).click();
  };
  const typePlace = async (page: Page, text: string) => {
    const place = page.getByRole('dialog').getByRole('combobox', { name: 'City, state or ZIP' });
    await place.fill(text);
    await expect(page.getByRole('option').first()).toBeVisible();
    await place.press('Enter');
  };

  test('a first visit already shows homes, with nothing to choose', async ({ page }) => {
    const heights: number[] = [];
    await page.route('**/listings/nearby', async (route) => {
      heights.push(await heightOf(page));
      await route.continue();
    });
    await page.goto('/');
    const picks = picksOf(page);
    await expect(picks.getByRole('article')).toHaveCount(3);
    await expect(picks).toContainText('Around Miami, FL, a busy area in your time zone.');
    await expect(picks.getByRole('article').first()).toContainText(/miles? from Miami/);
    // Có nhà rồi thì phần bên dưới không bị đẩy đi.
    expect(await heightOf(page)).toBe(heights[0]);
    await expectAccessible(page);
    await picks.getByRole('link', { name: 'See all homes in Miami' }).click();
    await expect(page).toHaveURL(/\/homes\?state=FL&city=Miami$/);
  });

  test.describe('outside the United States', () => {
    test.use({ timezoneId: 'Asia/Ho_Chi_Minh' });
    test('starts where there are the most homes', async ({ page }) => {
      await page.goto('/');
      await expect(picksOf(page)).toContainText('Around Austin, TX, where we have the most homes.');
      await expect(picksOf(page).getByRole('article')).toHaveCount(3);
    });
  });

  test('follows what the visitor searches for, without an account', async ({ page }) => {
    await page.goto('/homes?state=WA&city=Seattle&beds=2');
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('homes.searched')))
      .toContain('Seattle');
    await page.goto('/');
    const picks = picksOf(page);
    await expect(picks).toContainText('Around Seattle, WA, where you have been looking.');
    await expect(picks.getByRole('article')).toHaveCount(3);

    // Xoá thì máy không còn nhớ gì, và gợi ý quay về lúc mới vào.
    await openArea(page);
    await expect(page.getByRole('dialog')).toContainText('never from who you are');
    await page.getByRole('button', { name: 'Clear my area and history' }).click();
    await expect(picks).toContainText('Around Miami, FL');
    expect(await page.evaluate(() => localStorage.getItem('homes.searched'))).toBeNull();
  });

  test('two visitors with different tastes see different homes first', async ({
    page,
    request,
  }) => {
    const api = await request.get('http://localhost:4100/api/v1/listings?limit=3&city=San%20Jose');
    const homes = ((await api.json()) as ListingPage).data;
    const picks = picksOf(page);
    const firsts: string[] = [];
    for (const home of homes.slice(0, 2)) {
      await page.goto(listingPath(home));
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('homes.seen')))
        .toContain(home.id);
      await page.goto('/');
      await expect(picks).toContainText('Around San Jose, CA, where you have been looking.');
      await expect(picks.getByRole('article')).toHaveCount(3);
      // Căn đã xem nhường chỗ cho căn mới.
      await expect(picks.getByRole('article').last()).toContainText(home.addressLine);
      firsts.push(await picks.getByRole('article').first().innerText());
      await page.evaluate(() => localStorage.clear());
    }
    expect(firsts[0]).not.toBe(firsts[1]);
  });

  test('asks for the location only on a press, and keeps it rough and off the URL', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 30.267153, longitude: -97.743057 });
    const sent: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/listings/nearby')) sent.push(request.postData() ?? '');
    });
    await page.goto('/');
    const picks = picksOf(page);
    await expect(picks.getByRole('article')).toHaveCount(3);
    expect(sent).toEqual(['{"near":{"city":"Miami","state":"FL"}}']);

    await useLocation(page);
    await expect(picks).toContainText('Around your rough location. Homes within 10 miles.');
    await expect(picks.getByRole('article').first()).toContainText(/About \d miles? away/);
    await expect(picks.getByRole('article').first()).toContainText('One of the closest homes');
    expect(sent.slice(1)).toEqual(['{"near":{"latitude":30.27,"longitude":-97.74}}']);
    await expect(page).toHaveURL(/3100\/$/);

    // Lần sau mở lại vẫn nhớ, và xoá được.
    await page.reload();
    await expect(picks).toContainText('Around your rough location.');
    await openArea(page);
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Clear my area and history' }).click();
    await expect(picks).toContainText('Around Miami, FL');
    expect(await page.evaluate(() => localStorage.getItem('homes.nearby'))).toBeNull();
  });

  test('a visitor who says no to sharing keeps the picks and can type a place', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    const picks = picksOf(page);
    await expect(picks.getByRole('article')).toHaveCount(3);
    const height = await heightOf(page);
    await useLocation(page);
    await expect(page.getByRole('dialog').getByRole('status')).toContainText(
      'did not share your location',
    );
    await expect(picks.getByRole('article')).toHaveCount(3);
    await expectAccessible(page);
    await typePlace(page, 'Austin');
    await expect(picks).toContainText('Around Austin, TX.');
    await expect(picks.getByRole('article').first()).toContainText('Austin, TX');
    expect(await heightOf(page)).toBe(height);
    expect(await sidewaysScroll(page)).toBe(0);
  });

  test('a location far from every home asks for a city', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 10.7769, longitude: 106.7009 });
    await page.goto('/');
    const picks = picksOf(page);
    await expect(picks.getByRole('article')).toHaveCount(3);
    await useLocation(page);
    await expect(picks).toContainText('No homes for sale within 250 miles');
    await expect(picks).toContainText('If you are outside the United States');
    await expectAccessible(page);
    await picks.getByRole('button', { name: 'Clear my area and history' }).click();
    await expect(picks.getByRole('article').first()).toContainText('Miami, FL');
  });

  test('a failed request can be tried again', async ({ page }) => {
    await page.route('**/listings/nearby', (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto('/');
    const picks = picksOf(page);
    await expect(picks.getByRole('alert')).toBeVisible({ timeout: 15_000 });
    await page.unroute('**/listings/nearby');
    await picks.getByRole('button', { name: 'Try again' }).click();
    await expect(picks.getByRole('article')).toHaveCount(3);
  });

  test('reads right to left in Arabic, in the dark, on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/ar');
    const picks = page.getByRole('region', { name: 'منازل مختارة لك' });
    await expect(picks.getByRole('article')).toHaveCount(3);
    expect(await sidewaysScroll(page)).toBe(0);
    await expectAccessible(page);
  });
});
