import { readFile } from 'node:fs/promises';
import { readSheet } from 'read-excel-file/node';
import { listingPath, type ListingCard } from '@homes/shared';
import { expect, test, type Cookie, type Page } from '@playwright/test';
import { expectAccessible } from './a11y';
import { linkFromMail, logIn as fillLogIn, logOut, signUp, textFromMail } from './mail';
import { sidewaysScroll } from './sideways';
import { totp } from './totp';

/** Khu quản lý của agent: đăng nhập thật, API thật, database `homes_e2e`. */
async function logIn(page: Page, email: string) {
  await page.goto('/login');
  await fillLogIn(page, email, 'Password-12345!');
}

const sessions = new Map<string, Cookie[]>();

/**
 * Nhiều ca dùng chung một tài khoản, mà mỗi email chỉ được đăng nhập 5 lần mỗi phút. Phiên còn dùng được
 * thì dùng lại; ca trước đã đăng xuất thì đăng nhập mới.
 */
async function reuseLogIn(page: Page, email: string) {
  await page.context().addCookies(sessions.get(email) ?? []);
  const me = await page.request.get('http://localhost:4100/api/v1/agents/me');
  if (me.ok()) {
    await page.goto('/account/homes');
  } else {
    await page.context().clearCookies();
    await logIn(page, email);
  }
  await expect(page).toHaveURL(/\/account\/homes$/);
  sessions.set(email, await page.context().cookies());
}

const logInAsAgent = (page: Page) => reuseLogIn(page, 'agent@example.com');
const logInAsManager = (page: Page) => reuseLogIn(page, 'manager@example.com');

const pick = async (page: Page, label: string, option: string) => {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

/** Mở một tin trong hộp thư. Bấm trước khi trang nạp xong JavaScript thì mất cú bấm nên thử lại. */
async function openMessage(page: Page, name: string) {
  const main = page.getByRole('main');
  const opened = main.getByRole('region', { name });
  await expect(async () => {
    await main.getByRole('listitem').getByRole('button').filter({ hasText: name }).click();
    await expect(opened).toBeVisible({ timeout: 2000 });
  }).toPass();
  return opened;
}

/** Cột thông tin khách. Chỉ đứng sẵn cạnh cuộc trò chuyện khi màn hình đủ rộng. */
const WIDE = { width: 1600, height: 900 };
const clientInfo = (page: Page) => page.getByRole('region', { name: 'Client info' });

test('on a phone every account page is one tap away in the bottom bar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  const bar = page.getByRole('navigation', { name: 'Account' });
  await expect(bar.getByRole('link')).toHaveText(['Overview', 'Homes', /Inbox$/, 'Calendar']);
  await bar.getByRole('link', { name: 'Overview' }).click();
  await expect(page).toHaveURL(/\/account\/overview$/);
  await expect(bar.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
  await bar.getByRole('button', { name: 'More' }).click();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Your account' }).click();
  await expect(page).toHaveURL(/\/account\/settings$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Your account' })).toBeVisible();
});

test('the overview shows a manager the whole team, and an agent only their own numbers', async ({
  page,
  request,
}) => {
  // Chưa ai hỏi nhà nào thì phần "Homes people ask about" ẩn đi, nên phải có một tin trước.
  const api = 'http://localhost:4100/api/v1';
  const { data: homes } = (await (await request.get(`${api}/listings?limit=50`)).json()) as {
    data: { id: string; addressLine: string }[];
  };
  const sent = await request.post(`${api}/leads`, {
    data: {
      listingId: homes.find(({ addressLine }) => addressLine === '123 Willow Glen Way')?.id,
      name: 'Curious Buyer',
      email: 'curious@example.com',
    },
  });
  expect(sent.ok()).toBe(true);
  await logInAsAgent(page);
  await page.goto('/account/overview');
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Homes people ask about' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Buyers by agent' })).toHaveCount(0);
  // Khu quản lý bỏ menu của khách; trang tìm nhà cũng tràn hết bề ngang nhưng vẫn phải giữ menu đó.
  const banner = page.getByRole('banner');
  await expect(banner.getByRole('link', { name: 'View website' })).toBeVisible();
  await expect(banner.getByRole('link', { name: 'Buy', exact: true })).toBeHidden();
  // Khối đầu trang nói luôn ai đang chờ, bấm tên là mở đúng cuộc trò chuyện đó.
  const waiting = page.locator('section', { hasText: 'Buyers to answer' });
  await expect(waiting.getByRole('listitem').first()).toContainText(/Curious Buyer.*Waiting \d+/);
  await expect(waiting.getByRole('link', { name: 'Curious Buyer' }).first()).toHaveAttribute(
    'href',
    /\/account\/inbox\?status=new&message=/,
  );
  await expectAccessible(page);
  await page.getByRole('link', { name: /^Sellers waiting/ }).click();
  await expect(page).toHaveURL(/\/account\/inbox\?tab=sellers&status=new$/);
  await page.context().clearCookies();
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page.goto('/account/overview');
  const team = page.locator('section', { hasText: 'Buyers by agent' });
  await expect(team.getByRole('listitem')).not.toHaveCount(0);
  await expectAccessible(page);
});

test('work pages keep the chosen theme and render the same on both sides', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Không dùng tài khoản agent: nhiều ca khác đăng nhập nó trong cùng một phút.
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  for (const path of [
    'overview',
    'inbox',
    'calendar',
    'calendar?view=visits',
    'inbox?tab=sellers',
    'homes',
  ]) {
    await page.goto(`/account/${path}`);
    // Menu mở được là React đã chạy xong, nên lỗi dựng lại trang, nếu có, đã nổ ra.
    await page.getByRole('button', { name: 'Your account menu' }).click();
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  }
  expect(errors).toEqual([]);
  await page.goto('/es/account');
  await expect(page).toHaveURL(/\/es\/account\/homes$/);
});

test('a home form fits its boxes beside the photos', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await logIn(page, 'admin@example.com');
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page.goto('/es/account/homes/new');
  const boxes = page.getByRole('main').getByRole('combobox');
  await expect(boxes).toHaveCount(3);
  for (const box of await boxes.all()) {
    expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test('a visitor is sent to log in, a buyer is told the page is for agents', async ({ page }) => {
  for (const path of ['homes', 'inbox', 'calendar', 'profile', 'saved', 'settings']) {
    await page.goto(`/account/${path}`);
    await expect(page).toHaveURL(/\/login$/);
  }
  await logIn(page, 'buyer@example.com');
  await expect(page).toHaveURL(/\/account\/saved$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Saved homes' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link')).toHaveText([
    'Saved homes',
    'Your messages',
    'Selling your home',
    'Your account',
  ]);
  await page.goto('/account/homes');
  await expect(page.getByText('You cannot open this page')).toBeVisible();
});

test('account pages arrive with their content, without a loading flash', async ({ page }) => {
  await logIn(page, 'buyer@example.com');
  await expect(page).toHaveURL(/\/account\/saved$/);
  const html = await (await page.request.get('/account/settings')).text();
  expect(html).toContain('>buyer@example.com<');
});

test('a buyer finds the account and log out in the phone menu', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await logIn(page, 'buyer@example.com');
  await expect(page).toHaveURL(/\/account\/saved$/);
  const opener = page.getByRole('button', { name: 'Open menu' });
  await opener.click();
  await page.getByRole('link', { name: 'Your account' }).click();
  await expect(page).toHaveURL(/\/account\/settings$/);
  await opener.click();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  const question = page.getByRole('alertdialog');
  await expectAccessible(page);
  await question.getByRole('button', { name: 'Stay logged in' }).click();
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await question.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/localhost:3100\/$/);
});

test('a buyer downloads a copy of their own data', async ({ page }) => {
  await logIn(page, 'buyer@example.com');
  await expect(page).toHaveURL(/\/account\/saved$/);
  await page.getByRole('button', { name: 'Your account menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Your account' }).click();
  await expect(page.getByRole('main').getByText('buyer@example.com')).toBeVisible();
  await expectAccessible(page);
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download my data' }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe('my-data.json');
  const data = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(data.account.email).toBe('buyer@example.com');
  await expect(page.getByText('Your data was downloaded.')).toBeVisible();
});

test('a buyer changes their name and password, and logs out another device', async ({
  page,
  browser,
}) => {
  const email = `self-${Date.now()}@example.com`;
  await signUp(page, email, 'First-Password-1');
  const phone = await (await browser.newContext()).newPage();
  await phone.goto('/login');
  await fillLogIn(phone, email, 'First-Password-1');
  await expect(phone).toHaveURL(/\/account\/saved$/);

  await page.goto('/account/settings');
  const safety = page.getByRole('navigation', { name: 'Account safety' });
  await expect(safety.getByRole('link', { name: 'Two-step login Off' })).toBeVisible();
  await expect(safety.getByRole('link', { name: 'Devices logged in 2' })).toBeVisible();
  await safety.getByRole('link', { name: /^Password/ }).click();
  await expect(page).toHaveURL(/#password$/);
  const saveName = page.getByRole('button', { name: 'Save name' });
  // Gõ trước khi JS gắn xong thì form chưa nhận.
  await expect(async () => {
    await page.getByLabel('Name', { exact: true }).fill('');
    await page.getByLabel('Name', { exact: true }).fill('Ann Q. Lee');
    await expect(saveName).toBeEnabled({ timeout: 1000 });
  }).toPass();
  await saveName.click();
  await expect(page.getByText('Your name was changed.')).toBeVisible();
  await page.getByRole('button', { name: 'Your account menu' }).click();
  await expect(page.getByRole('dialog').getByText('Ann Q. Lee')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^Log out of Chrome/ }).click();
  await expect(page.getByText(/^Chrome.* was logged out\.$/)).toBeVisible();
  await phone.goto('/account/settings');
  await expect(phone).toHaveURL(/\/login$/);

  await page.getByRole('button', { name: 'Change password' }).click();
  await page.getByLabel('Your current password').fill('Not-My-Password-1');
  await page.getByLabel('New password').fill('Second-Password-2');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Incorrect password.')).toBeVisible();
  await page.getByLabel('Your current password').fill('First-Password-1');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Your password was changed.', { exact: false })).toBeVisible();
  // Máy đang dùng vẫn đăng nhập.
  await page.reload();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Ann Q. Lee');

  await phone.goto('/login');
  await fillLogIn(phone, email, 'Second-Password-2');
  await expect(phone).toHaveURL(/\/account\/saved$/);
  await phone.context().close();
});

test('a buyer reads the messages they sent and the answers', async ({ page, request, browser }) => {
  const question = `Is the garage included? ${Date.now()}`;
  const home = (await (await request.get('http://localhost:4100/api/v1/listings?limit=1')).json())
    .data[0];
  const created = await request.post('http://localhost:4100/api/v1/leads', {
    data: {
      listingId: home.id,
      name: 'Demo buyer',
      email: 'buyer@example.com',
      message: question,
    },
  });
  const { data: lead } = (await created.json()) as { data: { id: string } };
  const manager = await (await browser.newContext()).newPage();
  await logInAsManager(manager);
  await expect(manager).not.toHaveURL(/login/);
  const answer = `Yes, it is. ${Date.now()}`;
  const replied = await manager.request.post(
    `http://localhost:4100/api/v1/leads/${lead.id}/replies`,
    { headers: { origin: 'http://localhost:3100' }, data: { message: answer } },
  );
  expect(replied.ok()).toBe(true);
  await page.setViewportSize({ width: 360, height: 740 });
  await logIn(page, 'buyer@example.com');
  await expect(page).toHaveURL(/\/account\/saved$/);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Your messages' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Your messages' })).toBeVisible();
  // Mỗi agent một cuộc trò chuyện, vừa có lời mới thì đứng đầu.
  const row = page
    .locator('#content')
    .getByRole('listitem')
    .filter({ has: page.getByRole('button') })
    .first();
  await expect(row).toContainText(answer);
  await expect(row).toContainText(home.addressLine);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await row.getByRole('button').click();
  await expect(page).toHaveURL(/message=/);
  // Cột danh sách đang ẩn cũng có các chữ này, nên chỉ tìm trong tin đang mở.
  const open = page.getByRole('region').filter({ has: page.getByRole('heading', { level: 2 }) });
  await expect(open.getByText(question)).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: answer }).first()).toBeVisible();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Notifications' }).getByRole('link').first(),
  ).toContainText('Your agent answered you about');
  await expectAccessible(page);
  await page.keyboard.press('Escape');

  // Khách viết lại, quản lý đang mở sẵn trang của khách thấy ngay.
  await manager.goto(`/account/inbox/${lead.id}`);
  await expect(manager.getByText(answer).first()).toBeVisible();
  const back = `Great, see you ${Date.now()}`;
  await page.getByLabel('Your message', { exact: true }).fill(back);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('listitem').filter({ hasText: back }).first()).toBeVisible();

  // Màn rộng: chỉ lời nhắn cuộn, tên agent và ô nhập luôn nằm trong màn hình.
  await page.setViewportSize({ width: 1440, height: 800 });
  const box = page.getByLabel('Your message', { exact: true });
  await expect(box).toBeInViewport({ ratio: 1 });
  const chat = open.getByRole('group').first();
  await chat.evaluate((node) => node.scrollTo(0, 0));
  await expect(box).toBeInViewport({ ratio: 1 });
  await expect(open.getByRole('heading', { level: 2 })).toBeInViewport();
  // Cuộn trang thì khung vẫn giữ chiều cao, và trang dừng ngay sau footer.
  const height = (await open.boundingBox())!.height;
  await page.evaluate(() => window.scrollTo({ top: 5000, behavior: 'instant' }));
  await expect(page.getByRole('contentinfo')).toBeInViewport();
  expect((await open.boundingBox())!.height).toBe(height);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expectAccessible(page);
  await page.setViewportSize({ width: 360, height: 740 });

  // Agent trả lời lúc trang đang mở: lời đó và chuông hiện ngay, không tải lại trang.
  const live = `See you at the door. ${Date.now()}`;
  await manager.request.post(`http://localhost:4100/api/v1/leads/${lead.id}/replies`, {
    headers: { origin: 'http://localhost:3100' },
    data: { message: live },
  });
  await expect(page.getByRole('listitem').filter({ hasText: live }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Notifications, \d+ new/ })).toBeVisible();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await expect(manager.getByText(back).first()).toBeVisible();

  // Nhà agent chọn nằm ngay trong cuộc trò chuyện, khách bấm thích ở đó.
  await manager.request.post(`http://localhost:4100/api/v1/leads/${lead.id}/home-sets`, {
    headers: { origin: 'http://localhost:3100' },
    data: { listingIds: [home.id], message: 'What do you think?' },
  });
  await expect(open.getByText('What do you think?').last()).toBeVisible();
  const like = open.getByRole('button', { name: 'I like it' }).last();
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await expect(manager.getByText('Likes it').last()).toBeVisible();
  await expectAccessible(page);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await page
    .getByRole('link', { name: /picked 1 home for you/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`message=${lead.id}`));
  await page.reload();
  await expect(like).toHaveAttribute('aria-pressed', 'true');
});

test('an agent adds, edits and removes a home and the public site follows', async ({ page }) => {
  const street = `${Date.now()} Test Ln`;
  await logInAsAgent(page);
  // Trang công khai đã nằm trong cache trước khi có nhà mới.
  const publicHome = async () => (await page.request.get('/')).text();
  expect(await publicHome()).not.toContain(street);

  await page.getByRole('link', { name: 'Add a home' }).click();
  await page.getByRole('button', { name: 'Add home' }).click();
  await expect(page.getByText('Enter a price in whole dollars.')).toBeVisible();
  // Thiếu gì thì liệt kê cạnh nút gửi, con trỏ tới ô đầu tiên; bấm tên ô thì tới ô đó.
  await expect(page.getByLabel('Price ($)')).toBeFocused();
  const missing = page.getByRole('group', { name: 'Still to complete:' });
  await missing.getByRole('button', { name: 'Bathrooms' }).click();
  await expect(page.getByLabel('Bathrooms')).toBeFocused();
  await expect(page.getByLabel('Bathrooms')).toBeInViewport();

  await page.getByLabel('Price ($)').fill('$1,234,000');
  await page.getByLabel('Street address and unit').fill(street);
  await page.getByLabel('City', { exact: true }).fill('St. Louis');
  await page.getByLabel('State', { exact: true }).fill('mo');
  await page.getByLabel('ZIP code').fill('63101');
  await page.getByLabel('Bedrooms').fill('3');
  await page.getByLabel('Bathrooms').fill('2.5');
  await page.getByLabel('Description').fill('Quiet street, no kids.');
  await expect(page.getByText('Check this wording: “no kids”.')).toBeVisible();
  await page.getByLabel('Description').fill('Quiet street.');
  await expect(page.getByText('Check this wording')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add home' }).click();
  await page.getByLabel('Latitude').fill('38.63');
  await page.getByLabel('Longitude').fill('-90.2');
  await page.getByLabel('Garage spaces').fill('2');
  await page.locator('summary', { hasText: 'Yard and outdoors' }).click();
  // Ô thật ẩn đi, người dùng bấm vào nhãn.
  await page.locator('label', { hasText: 'Private pool' }).click();
  await expect(page.getByRole('checkbox', { name: 'Private pool' })).toBeChecked();
  await page.getByRole('button', { name: 'Add a room' }).click();
  await page.getByRole('button', { name: 'Add home' }).click();
  await expect(page.getByText('Enter the length and width in feet, from 1 to 200.')).toBeVisible();
  await page.getByLabel('Length (ft)').fill('20');
  await page.getByLabel('Width (ft)').fill('14.5');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Add home' }).click();

  await expect(page).toHaveURL(/#photos$/);
  await page.getByRole('link', { name: 'All homes' }).click();
  await expect(page).toHaveURL(/\/account\/homes$/);
  const row = page.locator('#content').getByRole('listitem').filter({ hasText: street });
  await expect(row).toContainText('$1,234,000');
  expect(await publicHome()).toContain(street);
  // Tên trên URL mất dấu chấm, trang vẫn phải tìm ra thành phố thật.
  const area = await (await page.request.get('/mo/st-louis')).text();
  expect(area).toContain('St. Louis, MO');
  expect(area).toContain(street);

  await row.getByRole('link', { name: `Edit ${street}` }).click();
  await expect(page.getByLabel('Description')).toHaveValue('Quiet street.');
  await page.getByLabel('Price ($)').fill('1100000');
  await pick(page, 'Status', 'Pending');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(row).toContainText('$1,100,000');
  await expect(row).toContainText('Pending');
  expect(await publicHome()).not.toContain(street);
  // Trang công khai của nhà có nhãn giảm giá và lịch sử, cập nhật ngay sau khi lưu.
  const publicUrl = (await row
    .getByRole('link', { name: street, exact: true })
    .getAttribute('href'))!;
  const publicPage = await page.context().newPage();
  await publicPage.goto(publicUrl);
  const history = publicPage.getByRole('region', { name: 'Price history' }).getByRole('listitem');
  await expect(history).toHaveCount(2);
  await expect(history.first()).toContainText('Price cut $134,000. Sale pending$1,100,000');
  await expect(history.last()).toContainText('Listed$1,234,000');
  await expect(publicPage.getByRole('region', { name: 'Home facts' })).toContainText(
    'Private pool',
  );
  await expect(publicPage.getByRole('region', { name: 'Room sizes' })).toContainText(
    'Living room20 × 14.5 ft',
  );
  await expectAccessible(publicPage);
  await publicPage.close();

  const status = page.getByRole('group', { name: 'Status' });
  await status.getByRole('button', { name: /^Sold/ }).click();
  await expect(page).toHaveURL(/\?status=sold$/);
  await expect(row).toHaveCount(0);
  await status.getByRole('button', { name: /^Pending/ }).click();

  await row.getByRole('button', { name: `Remove ${street}` }).click();
  const dialog = page.getByRole('alertdialog');
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Keep home' }).click();
  await expect(dialog).toBeHidden();
  await row.getByRole('button', { name: `Remove ${street}` }).click();
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText(`${street} removed.`)).toBeVisible();
  await expect(row).toHaveCount(0);

  await status.getByRole('button', { name: /^Removed/ }).click();
  await expect(row).toContainText('Removed on');
  await expectAccessible(page);
  await row.getByRole('button', { name: `Restore ${street}` }).click();
  await expect(page.getByText(`${street} is back, off the market.`)).toBeVisible();
  await expect(row).toHaveCount(0);
  await status.getByRole('button', { name: /^Off market/ }).click();
  await expect(row).toContainText('Off market');
  expect(await publicHome()).not.toContain(street);
  await row.getByRole('button', { name: `Remove ${street}` }).click();
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(row).toHaveCount(0);
});

test('the inbox shows buyers and sellers, and closes on log out', async ({ page, request }) => {
  const stamp = Date.now();
  const api = 'http://localhost:4100/api/v1';
  const { data } = await (await request.get(`${api}/listings?limit=1`)).json();
  await request.post(`${api}/leads`, {
    data: {
      listingId: data[0].id,
      name: `Buyer ${stamp}`,
      email: `b-${stamp}@example.com`,
      message: 'Hi',
    },
  });
  await request.post(`${api}/leads`, {
    data: {
      listingId: data[0].id,
      name: `Visitor ${stamp}`,
      // Email riêng: tin cùng email được gom lại, khách của lần chạy hỏng trước sẽ che mất.
      email: `v-${stamp}@example.com`,
      // Hôm nay, để đứng đầu danh sách hẹn dù database còn khách của lần chạy trước.
      tourDate: new Date().toISOString().slice(0, 10),
      tourPart: 'morning',
    },
  });
  await request.post(`${api}/seller-requests`, {
    data: {
      address: `${stamp} Seller St, Austin, TX`,
      phone: '4085550100',
      contactConsent: true,
      consentText: 'I agree.',
    },
  });

  await logInAsAgent(page);
  await page.setViewportSize(WIDE);
  await page.getByRole('link', { name: 'Inbox' }).click();
  await openMessage(page, `Buyer ${stamp}`);
  await expect(page).toHaveURL(/\?message=/);
  await expect(page.getByRole('heading', { name: `Buyer ${stamp}` })).toBeVisible();
  await expectAccessible(page);

  // Cột thông tin khách ẩn được, và lần sau mở lại vẫn ẩn.
  await page.getByRole('button', { name: 'Hide client info' }).click();
  await expect(clientInfo(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Client info' })).toBeFocused();
  await page.reload();
  await expect(clientInfo(page)).toBeHidden();
  await expect(async () => {
    await page.getByRole('button', { name: 'Client info' }).click({ timeout: 1000 });
    await expect(clientInfo(page)).toBeVisible({ timeout: 2000 });
  }).toPass();

  const status = page.getByRole('group', { name: `Status of Buyer ${stamp}` });
  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PATCH' && response.ok(),
  );
  await status.getByText('Contacted').click();
  await saved;
  await page.getByRole('button', { name: `Add note about Buyer ${stamp}` }).click();
  await page.getByLabel('Note for your team').fill(`Call ${stamp} on Monday`);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByLabel('Note for your team')).toHaveCount(0);
  await pick(page, 'Filter by status', 'New');
  await expect(page).toHaveURL(/\?status=new$/);
  await expect(page.getByRole('heading', { name: `Buyer ${stamp}` })).toHaveCount(0);
  await pick(page, 'Filter by status', 'Contacted');
  await expect(page.getByRole('heading', { name: `Buyer ${stamp}` })).toBeVisible();
  await expect(page.getByText(`Call ${stamp} on Monday`)).toBeVisible();
  await linkFromMail(page, 'agent@example.com', 'New message about');

  const find = page.getByLabel('Name, email, phone or address');
  await pick(page, 'Filter by status', 'All messages');
  await find.fill('nobody like this');
  await expect(page.getByText('No messages match')).toBeVisible();
  await find.fill(`buyer ${stamp}`);
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(1);
  // Tên khách là dữ liệu cá nhân, không được lên URL. Đổi bộ lọc thì chữ đang tìm vẫn còn.
  expect(page.url()).not.toContain(String(stamp));
  await pick(page, 'Filter by status', 'New');
  await expect(page.getByText('No messages match')).toBeVisible();
  await expect(find).toHaveValue(`buyer ${stamp}`);
  await expect(page.getByRole('button', { name: 'Download Excel file' })).toHaveCount(0);

  // Buổi hẹn nằm ở lịch. Link cũ trong mail vẫn tới đúng chỗ.
  await page.goto('/account/inbox?tab=tours');
  await expect(page).toHaveURL(/\/account\/calendar\?view=visits$/);
  const visit = await openMessage(page, `Visitor ${stamp}`);
  await expect(visit).toContainText('Wants to visit on');
  await expect(page.getByRole('heading', { name: `Buyer ${stamp}` })).toHaveCount(0);
  await expectAccessible(page);
  const closed = page.waitForResponse(
    (response) => response.request().method() === 'PATCH' && response.ok(),
  );
  await clientInfo(page).getByText('Closed').click();
  await closed;
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
  await expect(visit).toHaveCount(0);

  await page.getByRole('link', { name: 'Inbox' }).click();
  await page.getByRole('link', { name: 'Sellers' }).click();
  await openMessage(page, `${stamp} Seller St`);
  await expect(page.getByRole('heading', { name: `${stamp} Seller St` })).toBeVisible();
  await expect(page.getByRole('link', { name: '(408) 555-0100' }).first()).toBeVisible();

  await logOut(page);
  await expect(page).toHaveURL(/localhost:3100\/$/);
  await page.goto('/account/inbox');
  await expect(page).toHaveURL(/\/login$/);
});

test('an agent edits the public profile and the agents page follows', async ({ page }) => {
  await logInAsAgent(page);
  await page.getByRole('link', { name: 'Public profile' }).click();
  const bio = page.getByLabel('About you');
  const license = page.getByLabel('License number');
  const save = page.getByRole('button', { name: 'Save profile' });
  await expect(license).toHaveValue('DEMO-1001');
  await expectAccessible(page);

  // Bản xem trước đổi theo chữ đang gõ, và nhắc phần còn thiếu.
  const preview = page.getByRole('complementary', { name: 'What people see' });
  await expect(preview).toContainText('License DEMO-1001');
  await license.fill('');
  await expect(preview).not.toContainText('DEMO-1001');
  await preview.getByRole('button', { name: 'Add your license number' }).click();
  await expect(license).toBeFocused();
  await expect(page.getByText('You have changes that are not saved.')).toBeVisible();
  await save.click();
  await expect(page.getByText('Add your license number to show your profile.')).toBeVisible();

  await license.fill('DEMO-1001');
  const before = await bio.inputValue();
  const text = `Knows San Jose well. ${Date.now()}`;
  const agentsPage = async () => (await page.request.get('/agents')).text();
  expect(await agentsPage()).not.toContain(text);
  await bio.fill(text);
  await save.click();
  await expect(page.getByText('Profile saved.').first()).toBeVisible();
  await expect(preview).toContainText(text);
  await expect(page.getByText('You have changes that are not saved.')).toBeHidden();
  expect(await agentsPage()).toContain(text);

  await bio.fill(before);
  const restored = page.waitForResponse((response) => response.request().method() === 'PUT');
  await save.click();
  expect((await restored).status()).toBe(200);
});

test('revalidate endpoint refuses callers without the secret', async ({ request }) => {
  const send = (headers?: Record<string, string>) =>
    request.post('/api/revalidate', { data: { tags: ['listings'] }, headers });
  expect((await send()).status()).toBe(401);
  expect((await send({ authorization: 'Bearer wrong' })).status()).toBe(401);
});

test('workspace pages do not scroll sideways, even in long or right-to-left languages', async ({
  page,
}) => {
  test.slow();
  await logInAsAgent(page);
  for (const [width, locale] of [
    [360, 'es'],
    [768, 'es'],
    [1024, 'es'],
    [360, 'tl'],
    [360, 'ar'],
    [1024, 'ar'],
  ] as const) {
    await page.setViewportSize({ width, height: 740 });
    for (const path of [
      'overview',
      'homes',
      'homes/new',
      'inbox',
      'calendar',
      'calendar?view=visits',
      'inbox?tab=sellers',
      'profile',
      'settings',
    ]) {
      await page.goto(`/${locale}/account/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const extra = await sidewaysScroll(page);
      expect(extra, `${locale} ${path} at ${width}px`).toBe(0);
    }
  }
});

test('on a phone a row of filters shows an arrow where more is hidden', async ({ page }) => {
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/account/activity');
  const kinds = page.getByRole('group', { name: 'Filter by kind' });
  const frame = kinds.locator('..');
  const before = frame.locator('button[aria-hidden]').first();
  const after = frame.locator('button[aria-hidden]').last();
  await expect(before).toHaveCSS('opacity', '0');
  await expect(after).toHaveCSS('opacity', '1');
  // Nút lọc cùng hàng với các nhóm, không rớt xuống dưới.
  const [row, filters] = await Promise.all([
    frame.boundingBox(),
    page.getByRole('main').getByRole('button', { name: 'Filters' }).boundingBox(),
  ]);
  expect(filters!.x).toBeGreaterThan(row!.x + row!.width);
  expect(Math.abs(filters!.y + filters!.height / 2 - row!.y - row!.height / 2)).toBeLessThan(2);
  await expect(async () => {
    await after.click();
    await expect(before).toHaveCSS('opacity', '1', { timeout: 1000 });
  }).toPass();
  await expectAccessible(page);
  // Mở thẳng vào nhóm cuối thì nhóm đó phải nằm trong tầm mắt, và phía sau không còn gì.
  await page.goto('/account/activity?type=views');
  await expect(page.getByRole('button', { name: 'Data views' })).toBeInViewport({ ratio: 1 });
  await expect(after).toHaveCSS('opacity', '0');
  for (const path of ['fr/account/inbox', 'es/account/inbox', 'fr/account/activity']) {
    await page.goto(`/${path}`);
    // Đủ cả hai nút thì hàng nút mới dài nhất.
    if (path.endsWith('inbox')) {
      await expect(page.getByRole('main').getByRole('button', { name: /Excel/ })).toBeVisible();
    }
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const extra = await sidewaysScroll(page);
    expect(extra, path).toBe(0);
  }
});

test('a manager removes two-step login for an agent who lost their phone', async ({ browser }) => {
  const agentPage = await (await browser.newContext()).newPage();
  const managerPage = await (await browser.newContext()).newPage();
  await logIn(agentPage, 'agent3@example.com');
  await expect(agentPage).toHaveURL(/\/account\/homes$/);
  await expect(agentPage.getByRole('link', { name: 'Brokerage' })).toHaveCount(0);
  await agentPage.goto('/account/settings');
  await agentPage.getByRole('button', { name: 'Turn on' }).click();
  await agentPage.locator('main input[type="password"]').fill('Password-12345!');
  await agentPage.getByRole('button', { name: 'Continue' }).click();
  const secret = await agentPage.locator('main code').innerText();
  await agentPage.getByLabel('Code').fill(totp(secret));
  await agentPage.getByRole('button', { name: 'Turn on' }).click();
  await expect(agentPage.getByRole('heading', { name: 'Save your backup codes' })).toBeVisible();

  await logInAsManager(managerPage);
  await expect(managerPage).toHaveURL(/\/account\/homes$/);
  await managerPage.getByRole('link', { name: 'Brokerage' }).click();
  await expect(managerPage.getByRole('heading', { name: 'Demo Manager (you)' })).toBeVisible();
  await expectAccessible(managerPage);
  const actions = managerPage.getByRole('button', { name: 'Actions for Test Agent' });
  const remove = managerPage.getByRole('button', { name: 'Remove two-step login for Test Agent' });
  await actions.click();
  await expectAccessible(managerPage);
  await remove.click();
  await managerPage.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(managerPage.getByText('Two-step login was removed for Test Agent.')).toBeVisible();
  // Hộp đóng lại thì con trỏ về nút đã mở nó.
  await expect(actions).toBeFocused();
  await actions.click();
  await expect(managerPage.getByRole('button', { name: /^Make manager/ })).toBeVisible();
  await expect(remove).toHaveCount(0);

  await agentPage.goto('/account/homes');
  await expect(agentPage).toHaveURL(/\/login$/);
  await agentPage.goto(
    await linkFromMail(agentPage, 'agent3@example.com', 'Two-step login was removed'),
  );
  await logIn(agentPage, 'agent3@example.com');
  await expect(agentPage).toHaveURL(/\/account\/homes$/);
});

test('an agent sets a profile photo, then manages the photos and open houses of a home', async ({
  page,
}) => {
  // Một lần đăng nhập cho cả hai loại ảnh: mỗi tài khoản có giới hạn số lần đăng nhập.
  test.slow();
  const street = `${Date.now()} Photo Lane`;
  await logInAsAgent(page);
  await page.goto('/account/profile');
  await page.locator('input[type=file]').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: await page.screenshot(),
  });
  await expect(page.getByText('Photo saved.')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Photo of / })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByText('Photo removed.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload a photo' })).toBeVisible();

  await page.goto('/account/homes');
  await page.getByRole('link', { name: 'Add a home' }).click();
  await expect(page).toHaveURL(/\/account\/homes\/new$/);
  for (const [label, value] of [
    ['Price ($)', '510000'],
    ['Street address and unit', street],
    // Thành phố mà không test nào đếm nhà.
    ['City', 'Marfa'],
    ['State', 'TX'],
    ['ZIP code', '79843'],
    ['Bedrooms', '2'],
    ['Bathrooms', '1'],
  ] as const) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  // Chọn nhiều ảnh ngay lúc tạo nhà; file không phải ảnh bị từ chối tại chỗ.
  const photos = page.getByRole('region', { name: 'Photos', exact: true });
  const picker = photos.locator('input[type=file]');
  const tiles = photos.getByRole('list', { name: 'Photos' }).getByRole('listitem');
  const png = await page.screenshot();
  await picker.setInputFiles([
    { name: 'front.png', mimeType: 'image/png', buffer: png },
    { name: 'extra.png', mimeType: 'image/png', buffer: png },
    { name: 'kitchen.png', mimeType: 'image/png', buffer: png },
    { name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('plan') },
  ]);
  await expect(page.getByText(/plan\.pdf: This is not a JPEG/)).toBeVisible();
  await expect(tiles).toHaveCount(3);
  await photos.getByRole('button', { name: 'Take out extra.png' }).click();
  await expect(photos.getByText('2 of 40 photos. They upload when you save')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Add home' }).click();
  await page.getByLabel('Latitude').fill('30.31');
  await page.getByLabel('Longitude').fill('-104.02');
  await page.getByRole('button', { name: 'Add home' }).click();

  // Nhà mới mở thẳng phần ảnh, ảnh đã chọn tự tải lên.
  await expect(page).toHaveURL(/\/account\/homes\/[^/]+#photos$/);
  await expect(photos.getByText('2 of 40 photos.')).toBeVisible();
  await picker.setInputFiles({
    name: 'fake.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a photo'),
  });
  await expect(photos.getByText('This is not a JPEG, PNG or WebP photo.')).toBeVisible();
  await photos.getByRole('button', { name: 'Dismiss fake.png' }).click();
  await expect(photos.getByText('fake.png')).toHaveCount(0);

  // Sửa trong hộp thoại; đóng bằng Esc vẫn lưu chữ đang gõ.
  const details = page.getByRole('dialog');
  await photos.getByRole('button', { name: 'Edit photo 2' }).click();
  await expectAccessible(page);
  await details.getByLabel('What the photo shows').fill('Kitchen');
  await page.keyboard.press('Escape');
  await expect(page.getByText('Photos saved.')).toBeVisible();
  await expect(photos.getByRole('button', { name: /Edit photo 2/ })).toBeFocused();
  // Đổi thứ tự chỉ bằng bàn phím, hộp thoại vẫn ở đúng ảnh đó.
  await page.keyboard.press('Enter');
  await details.getByLabel('Position').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: '2', exact: true })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('option', { name: '1, cover' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(details.getByRole('heading', { name: 'Photo 1 of 2' })).toBeVisible();
  await expect(details.getByLabel('What the photo shows')).toHaveValue('Kitchen');
  await details.getByRole('button', { name: 'Close' }).click();

  await page.reload();
  // Vừa tải lại trang, nút có thể chưa nhận bấm.
  await expect(async () => {
    // Hộp thoại mở chậm hơn nửa giây thì đã che nút: không bấm lại.
    if (!(await details.isVisible())) {
      await photos.getByRole('button', { name: /Edit photo 1/ }).click({ timeout: 500 });
    }
    await expect(details).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(details.getByLabel('What the photo shows')).toHaveValue('Kitchen');
  await details.getByRole('button', { name: 'Next photo' }).click();
  await details.getByRole('button', { name: 'Delete photo 2' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Photo deleted.')).toBeVisible();
  await expect(tiles).toHaveCount(1);
  const history = page.getByRole('region', { name: 'History' });
  await expect(history.getByText('Photo deleted')).toBeVisible();
  await expect(history.getByText('Home added')).toBeVisible();

  const openHouses = page.getByRole('region', { name: 'Open houses' });
  await expect(openHouses.getByLabel('Time zone of the home')).toHaveText('Central');
  const inTwoDays = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  await openHouses.getByLabel('Date').fill(inTwoDays);
  await openHouses.getByLabel('Ends').fill('12:30');
  await openHouses.getByRole('button', { name: 'Add open house' }).click();
  await expect(openHouses.getByText('Enter an end time after the start.')).toBeVisible();
  await openHouses.getByLabel('Ends').fill('15:30');
  await openHouses.getByRole('button', { name: 'Add open house' }).click();
  await expect(page.getByText('Open house added.')).toBeVisible();
  const planned = openHouses.getByRole('listitem');
  await expect(planned).toContainText(/1:00.*3:30\sPM C[SD]T/);
  await expectAccessible(page);

  // Trang công khai có ảnh ngay.
  await page.goto('/account/homes');
  await page.getByRole('link', { name: street, exact: true }).click();
  const cover = page.getByRole('img', { name: 'Kitchen' });
  await expect(cover).toBeVisible();
  await expect
    .poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.getByRole('region', { name: 'Open houses' })).toContainText(/3:30\sPM C[SD]T/);
  expect(await page.content()).toContain('"@type":"Event"');

  // Gỡ nhà thử, để các test đếm nhà không bị lệch.
  await page.goto('/account/homes');
  await page.getByRole('button', { name: `Remove ${street}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText(`${street} removed.`)).toBeVisible();
});

test('a manager invites someone, changes their role and removes them', async ({ browser }) => {
  const stamp = Date.now();
  const email = `hire-${stamp}@example.com`;
  const name = `Nora ${stamp}`;
  const manager = await (await browser.newContext()).newPage();
  await logInAsManager(manager);
  await expect(manager).toHaveURL(/\/account\/homes$/);
  await manager.goto('/account/staff');
  const inviteEmail = manager.getByLabel('Their email');
  // Bấm trước khi JS gắn xong thì hộp không mở.
  await expect(async () => {
    if (!(await inviteEmail.isVisible())) {
      await manager.getByRole('button', { name: 'Invite someone' }).click({ timeout: 1000 });
    }
    await expect(inviteEmail).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expectAccessible(manager);
  await manager.getByLabel('Their email').fill('not an email');
  await manager.getByRole('button', { name: 'Send invite' }).click();
  await expect(manager.getByLabel('Their email')).toHaveAttribute('aria-invalid', 'true');
  await manager.getByLabel('Their email').fill(email);
  await manager.getByRole('button', { name: 'Send invite' }).click();
  await expect(manager.getByRole('button', { name: `Send again: ${email}` })).toBeVisible();
  await expect(manager.getByRole('dialog')).toHaveCount(0);
  await expectAccessible(manager);

  const hire = await (await browser.newContext()).newPage();
  const link = await linkFromMail(hire, email, 'on Homes');
  await hire.goto(link);
  await expect(hire.getByRole('heading', { level: 1, name: /^Join / })).toBeVisible();
  await expectAccessible(hire);
  await hire.getByLabel('Your name').fill(name);
  await hire.getByLabel('Password', { exact: true }).fill('Password-12345!');
  await hire.getByRole('button', { name: 'Create account and join' }).click();
  await hire.getByRole('button', { name: 'Log in', exact: true }).last().click();
  await expect(hire).toHaveURL(/\/login$/);
  await fillLogIn(hire, email, 'Password-12345!');
  await expect(hire).toHaveURL(/\/account\/homes$/);
  await hire.goto(link);
  await expect(hire.getByText('The link has expired or was already used.')).toBeVisible();

  await manager.reload();
  await expect(manager.getByRole('button', { name: `Cancel invite: ${email}` })).toHaveCount(0);
  const actions = manager.getByRole('button', { name: `Actions for ${name}` });
  await actions.click();
  await manager.getByRole('button', { name: `Make manager: ${name}` }).click();
  const dialog = manager.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Make manager' }).click();
  await expect(dialog).toBeHidden();
  await actions.click();
  await expect(manager.getByRole('button', { name: `Make agent: ${name}` })).toBeVisible();
  await manager.keyboard.press('Escape');
  await expect(manager.getByRole('button', { name: 'Actions for Demo Manager' })).toHaveCount(0);

  await manager.getByRole('link', { name, exact: true }).click();
  await manager.getByRole('button', { name: 'Lock account' }).click();
  await dialog.getByRole('button', { name: 'Lock account' }).click();
  await expect(manager.getByRole('button', { name: 'Unlock account' })).toBeVisible();
  await expectAccessible(manager);
  await hire.goto('/account/homes');
  await expect(hire).toHaveURL(/\/login$/);
  await manager.getByRole('button', { name: 'Unlock account' }).click();
  await dialog.getByRole('button', { name: 'Unlock account' }).click();
  await expect(manager.getByRole('button', { name: 'Lock account', exact: true })).toBeVisible();
  await fillLogIn(hire, email, 'Password-12345!');
  await expect(hire).toHaveURL(/\/account\/homes$/);
  await manager.getByRole('link', { name: 'All staff' }).click();

  await actions.click();
  await manager.getByRole('button', { name: `Remove from staff: ${name}` }).click();
  await expect(dialog.getByRole('combobox')).toHaveText(/Demo Manager/);
  await expectAccessible(manager);
  await pick(manager, 'Who takes over their homes and clients?', 'Demo Agent');
  await dialog.getByRole('button', { name: 'Remove from staff' }).click();
  await expect(manager.getByText(`${name} was removed from your staff.`)).toBeVisible();
  await expect(manager.getByRole('button', { name: new RegExp(name) })).toHaveCount(0);
  await hire.goto('/account/homes');
  await expect(hire).toHaveURL(/\/login$/);
});

test('site support sees homes and staff of every company, but not the clients', async ({
  page,
}) => {
  await logIn(page, 'admin@example.com');
  await expect(page).toHaveURL(/\/account\/homes$/);
  await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Account' });
  await expect(menu.getByRole('link', { name: /Inbox/ })).toHaveCount(0);
  await menu.getByRole('link', { name: 'Overview' }).click();
  await expect(page.getByRole('heading', { name: 'Brokerages' })).toBeVisible();
  // Thu gọn cột menu: link vẫn dùng được, tải lại trang vẫn nhớ.
  const column = page.locator('[data-side-nav]');
  const full = (await column.boundingBox())!.width;
  await page.getByRole('button', { name: 'Collapse menu' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expand menu' })).toBeVisible();
  expect((await column.boundingBox())!.width).toBeLessThan(full / 2);
  await expect(menu.getByRole('link', { name: 'Overview' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Expand menu' }).click();
  await expect(page.getByRole('link', { name: 'Demo Realty' })).toBeVisible();
  await expectAccessible(page);
  await menu.getByRole('link', { name: 'Brokerages' }).click();
  await page.getByRole('searchbox', { name: 'Brokerage name' }).fill('demo');
  await expect(page).toHaveURL(/\/account\/brokerages\?text=demo$/);
  // Trang ngắn trên màn hình cao: cột menu vẫn chạm chân trang.
  await page.setViewportSize({ width: 1600, height: 1600 });
  const endOf = async () => {
    const box = (await column.boundingBox())!;
    return Math.round(box.y + box.height);
  };
  await expect
    .poll(async () => Math.round((await page.locator('footer').boundingBox())!.y) - (await endOf()))
    .toBe(0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Demo Realty' }).click();
  await expect(page).toHaveURL(/\/account\/users\?company=/);
  await page.goto('/account/users?access=no-mfa');
  await expect(page.getByRole('main').getByText('Buyer', { exact: true })).toHaveCount(0);
  await page.goto('/account/staff');
  await expect(page.getByRole('main').getByText('Demo Manager')).toBeVisible();
  // Chỉ quản lý công ty mới thêm, đổi hay gỡ người ở trang này.
  await expect(page.getByRole('button', { name: /Invite someone|Actions for / })).toHaveCount(0);
  await expectAccessible(page);
  await page.goto('/account/inbox');
  await expect(page.getByText('You cannot open this page')).toBeVisible();
});

test('site support finds an account, makes it an agent, locks it, and all of it is logged', async ({
  page,
  browser,
}) => {
  test.slow();
  const stamp = Date.now();
  const email = `users-${stamp}@example.com`;
  const person = await (await browser.newContext()).newPage();
  await signUp(person, email, 'Password-12345!');

  await logIn(page, 'admin@example.com');
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page
    .getByRole('navigation', { name: 'Account' })
    .getByRole('link', { name: 'Users' })
    .click();
  const main = page.getByRole('main');
  await main.getByLabel('Name or email').fill(email);
  const rows = main.getByRole('list').last().getByRole('listitem');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Buyer');
  // Từ khoá là dữ liệu cá nhân, không được lên URL.
  expect(page.url()).not.toContain('@');
  await expectAccessible(page);
  await rows.getByRole('link').click();

  await page.getByRole('button', { name: 'Change role' }).click();
  await pick(page, 'Role', 'Agent');
  await expect(page.getByRole('dialog').getByLabel('Brokerage')).toHaveText('Demo Realty');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save role' }).click();
  await expect(page.getByText(/^Role of .+ changed\.$/)).toBeVisible();
  await expect(main.getByText('from Buyer to Agent')).toBeVisible();
  await expectAccessible(page);
  await person.goto('/account/homes');
  await expect(person.getByRole('heading', { level: 1, name: 'Manage homes' })).toBeVisible();

  await page.getByRole('button', { name: 'Lock account' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Lock account' }).click();
  await expect(page.getByRole('button', { name: 'Unlock account' })).toBeVisible();
  await page.goto('/account/users?access=locked');
  await main.getByLabel('Name or email').fill(email);
  await expect(rows).toHaveCount(1);
  await rows.getByRole('link').click();
  await person.goto('/account/homes');
  await expect(person).toHaveURL(/\/login$/);

  // Trả về người mua, để danh sách nhân viên của test khác không đổi.
  await page.getByRole('button', { name: 'Change role' }).click();
  await pick(page, 'Role', 'Buyer');
  await expect(page.getByText('They leave Demo Realty')).toBeVisible();
  await page.getByRole('button', { name: 'Save role' }).click();
  await expect(main.getByText('from Agent to Buyer')).toBeVisible();

  await page.goto('/account/activity?type=people');
  await expect(main.getByText('Account locked').first()).toBeVisible();
  await expectAccessible(page);
});

test('opening an account right after typing works on a slow network', async ({ page }) => {
  await logIn(page, 'admin@example.com');
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page.goto('/account/users');
  await page.route(/account\/users\/.*_rsc/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByLabel('Name or email').fill('e');
  await page.getByRole('main').getByRole('list').last().getByRole('link').first().click();
  await expect(page).toHaveURL(/\/account\/users\/.+/);
});

test('a manager finds a home, edits it and comes back to the same list', async ({ page }) => {
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  const main = page.getByRole('main');
  const rows = main.getByRole('list').last().getByRole('listitem');
  await main.getByRole('searchbox', { name: 'Address, city or ZIP' }).fill('willow san jose');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('123 Willow Glen Way');
  await main.getByRole('button', { name: /^For sale/ }).click();
  await pick(page, 'Sort by', 'Highest price');
  await expect(page).toHaveURL(/text=willow\+san\+jose&status=active&sort=priceHigh/);
  await expect(main.getByText('1–1 of 1')).toBeVisible();
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Edit 123 Willow Glen Way' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit home' })).toBeVisible();
  await page.getByRole('link', { name: 'All homes' }).click();
  await expect(main.getByRole('searchbox')).toHaveValue('willow san jose');
  await page.getByRole('link', { name: 'Edit 123 Willow Glen Way' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(main.getByRole('searchbox')).toHaveValue('willow san jose');
  await expect(rows).toHaveCount(1);

  await main.getByRole('button', { name: /^Sold/ }).click();
  await main.getByRole('button', { name: 'Show all homes' }).click();
  await expect(rows.nth(1)).toBeVisible();
  await expect(page).toHaveURL(/\/account\/homes\?sort=priceHigh$/);

  // Điện thoại: bộ lọc nằm trong một nút.
  await page.setViewportSize({ width: 360, height: 740 });
  await main.getByRole('button', { name: 'Filters' }).click();
  await pick(page, 'Agent', 'Nobody yet');
  await expect(page).toHaveURL(/agent=none/);
  await expectAccessible(page);
});

test('a manager opens one agent, sees what changed and edits the brokerage', async ({
  page,
  request,
}) => {
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page.goto('/account/staff');
  await page.getByRole('link', { name: 'Demo Agent', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Demo Agent' })).toBeVisible();
  // Màn rộng: hồ sơ nằm cạnh danh sách nhà, không đẩy nó xuống dưới.
  const [profile, homes] = await Promise.all([
    page.getByRole('main').locator('dl').first().boundingBox(),
    page.getByRole('region', { name: 'Homes' }).boundingBox(),
  ]);
  expect(homes!.x).toBeGreaterThan(profile!.x + profile!.width);
  expect(homes!.y).toBeLessThan(profile!.y);
  await expect(page.getByRole('main').getByText('agent@example.com')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Homes' }).getByRole('listitem').first(),
  ).toBeVisible();
  await expectAccessible(page);
  await page.goto('/account/activity');
  await expect(page.getByRole('heading', { level: 1, name: 'Activity' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Data views' }).click();
  await expect(page).toHaveURL(/type=views/);
  await expect(page.getByText('Opening the same screen again')).toBeVisible();
  await expect(page.getByRole('main').getByText(/^\d+–\d+ of [\d,]+$/)).toBeVisible();
  await pick(page, 'Person', 'Demo Agent');
  await pick(page, 'Time', 'Last 7 days');
  await expect(page).toHaveURL(/type=views&person=.+&days=7/);
  await expectAccessible(page);
  await page.goto('/account/users');
  await expect(page.getByText('You cannot open this page')).toBeVisible();

  await page.goto('/account/inbox');
  // Ô tìm chạy được nghĩa là JS đã gắn xong, nút tải mới có tác dụng.
  const find = page.getByLabel('Name, email, phone or address');
  await expect(async () => {
    await find.fill('');
    await find.fill('nobody like this');
    await expect(page.getByText('No messages match')).toBeVisible({ timeout: 2000 });
  }).toPass();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Excel file' }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('clients.xlsx');
  const [columns] = await readSheet(await file.path());
  expect(columns?.slice(0, 3)).toEqual(['Received (UTC)', 'Name', 'Email']);
  await page.goto('/account/activity?type=clients');
  await expect(page.getByRole('main').getByText('Buyer list downloaded').first()).toBeVisible();

  // Cùng phiên với phần trên: mỗi tài khoản chỉ đăng nhập được 5 lần một phút.
  const footer = async () => (await request.get('/')).text();
  await page.getByRole('link', { name: 'Brokerage', exact: true }).click();
  // Người và thông tin công ty nằm chung một trang; địa chỉ cũ dẫn về đó.
  await expect(page).toHaveURL(/\/account\/staff$/);
  await expect(page.getByRole('link', { name: 'Demo Agent', exact: true })).toBeVisible();
  await page.goto('/account/brokerage');
  await expect(page).toHaveURL(/\/account\/staff$/);
  const license = page.getByLabel('License number');
  await expect(license).toHaveValue('DEMO-0001');
  await page.getByLabel('State that issued the license').fill('');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Use two letters, like CA')).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel('State that issued the license').fill('ca');
  await license.fill('DEMO-0002');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Brokerage details saved.')).toBeVisible();
  await expect.poll(footer).toContain('DEMO-0002');
  // Trả lại như cũ cho test khác.
  await license.fill('DEMO-0001');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(footer).toContain('DEMO-0001');
});

test('a manager hands over a home and a request; an agent takes a request and gives it back', async ({
  browser,
}) => {
  const manager = await (await browser.newContext()).newPage();
  const agent = await (await browser.newContext()).newPage();
  const address = `${Date.now()} Handover Ave, Marfa, TX`;
  const sent = await manager.request.post('http://localhost:4100/api/v1/seller-requests', {
    data: {
      address,
      phone: '408-555-0123',
      contactConsent: true,
      consentText: 'I agree to be contacted.',
    },
  });
  expect(sent.status()).toBe(202);

  await logInAsAgent(agent);
  const openRequests = async (page: Page) => {
    await page.getByRole('link', { name: 'Inbox' }).click();
    await page.getByRole('link', { name: 'Sellers' }).click();
  };
  await openRequests(agent);
  await openMessage(agent, address);
  // Máy nhỏ cũng thấy ngay nút nhận, không phải mở cột thông tin.
  await agent.getByRole('button', { name: `Take this request: ${address}` }).click();
  await agent.getByRole('button', { name: 'Client info' }).click();
  await expect(agent.getByText('This request is yours.')).toBeVisible();
  await expectAccessible(agent);
  await agent.getByRole('button', { name: `Give it back: ${address}` }).click();
  await expect(agent.getByText('The request is open to the whole team again.')).toBeVisible();
  await agent.keyboard.press('Escape');
  await expect(agent.getByRole('button', { name: `Take this request: ${address}` })).toBeVisible();

  await manager.setViewportSize(WIDE);
  await logInAsManager(manager);
  await expect(manager).toHaveURL(/\/account\/homes$/);
  await openRequests(manager);
  // Agent đã mở, nhưng quản lý thì chưa. Bấm vào mới là đã đọc, và tải lại vẫn thế.
  const row = manager.getByRole('main').getByRole('button').filter({ hasText: address });
  await expect(row).toContainText('Unread');
  await openMessage(manager, address);
  await expect(row).not.toContainText('Unread');
  await manager.reload();
  await expect(row).toBeVisible();
  await expect(row).not.toContainText('Unread');
  await pick(manager, `Handled by: ${address}`, 'Demo Manager');
  await expect(manager.getByText(`Demo Manager now handles ${address}.`)).toBeVisible();
  await expectAccessible(manager);
  // Đã có người nhận thì agent khác không thấy nữa.
  await agent.reload();
  await expect(agent.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
  await expect(agent.getByText(address)).toHaveCount(0);

  await manager.getByRole('link', { name: 'Brokerage', exact: true }).click();
  await manager.getByRole('link', { name: 'Demo Agent', exact: true }).click();
  const home = manager.getByRole('region', { name: 'Homes' }).getByRole('listitem').first();
  await home.getByRole('link', { name: /^Edit/ }).click();
  const section = manager.getByRole('region', { name: 'Listing agent' });
  const change = async (name: string) => {
    await pick(manager, 'Agent', name);
    await section.getByRole('button', { name: 'Change agent' }).click();
    await expect(manager.getByText(`${name} is now the listing agent.`)).toBeVisible();
  };
  await change('Demo Manager');
  const history = manager.getByRole('region', { name: 'History' });
  await expect(history.getByText('from Demo Agent to Demo Manager').first()).toBeVisible();
  await expectAccessible(manager);
  await change('Demo Agent');
});

test('site support has to say who is in charge of a new home', async ({ page }) => {
  await logIn(page, 'admin@example.com');
  await expect(page).toHaveURL(/\/account\/homes$/);
  await page.getByRole('link', { name: 'Add a home' }).click();
  await expect(page.getByRole('group', { name: 'Listing agent' })).toBeVisible();
  await page.getByRole('button', { name: 'Add home' }).click();
  await expect(page.getByText('Choose who is in charge of this home.')).toBeVisible();
  await pick(page, 'Agent', 'Demo Agent');
  await expect(page.getByText('Choose who is in charge of this home.')).toHaveCount(0);
  await expectAccessible(page);
});

test('an agent sends the owner a private report, then stops sharing it', async ({
  page,
  browser,
  request,
}) => {
  await logInAsAgent(page);
  await page.goto('/account/homes?text=almaden');
  await page.getByRole('main').getByRole('link', { name: 'Edit 88 Almaden Ct' }).click();
  await expect(page).toHaveURL(/\/account\/homes\/[^/?]+/);
  const listingId = new URL(page.url()).pathname.split('/').at(-1);
  const stamp = Date.now();
  await request.post('http://localhost:4100/api/v1/leads', {
    data: { listingId, name: `Hidden ${stamp}`, email: `hidden-${stamp}@example.com` },
  });

  const panel = page.locator('section', { hasText: 'Report for the owner' });
  await panel.getByRole('button', { name: /^Make a (new )?link$/ }).click();
  const link = await page.getByLabel('Owner link').inputValue();
  await expectAccessible(page);
  await page.keyboard.press('Escape');

  // Chủ nhà không có tài khoản.
  const owner = await (await browser.newContext()).newPage();
  const response = await owner.goto(link);
  expect(response?.headers()['content-security-policy']).toContain("'nonce-");
  expect(response?.headers()['cache-control']).toContain('no-store');
  await expect(owner.getByRole('heading', { level: 1, name: '88 Almaden Ct' })).toBeVisible();
  await expect(
    owner.getByRole('heading', { name: /buyer messages? about your home/ }),
  ).toBeVisible();
  await expect(owner.getByRole('main')).not.toContainText(`${stamp}`);
  await expectAccessible(owner);
  await owner.setViewportSize({ width: 360, height: 740 });
  expect(await sidewaysScroll(owner)).toBe(0);

  await panel.getByRole('button', { name: 'Stop sharing' }).click();
  await expect(panel.getByRole('button', { name: 'Make a link' })).toBeVisible();
  await owner.reload();
  await expect(owner.getByRole('heading', { name: 'This link no longer works' })).toBeVisible();
  await expectAccessible(owner);
});

test.describe('client follow-up', () => {
  // API tính "hôm nay" theo nơi sang ngày muộn nhất nước Mỹ, nên trình duyệt cũng ở đó.
  test.use({ timezoneId: 'Pacific/Honolulu' });

  test('an agent adds a caller, sets a visit time, and the client confirms without an account', async ({
    page,
    browser,
  }) => {
    // Mail chờ khoảng một phút mới đi, để gộp các lời gửi liền nhau.
    test.setTimeout(240_000);
    await page.setViewportSize(WIDE);
    const info = clientInfo(page);
    const stamp = Date.now();
    const name = `Caller ${stamp}`;
    const email = `caller-${stamp}@example.com`;
    await logInAsAgent(page);
    await page.goto('/account/inbox');
    await page.getByRole('button', { name: 'Add client' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Add client' }).click();
    await expect(dialog.getByText('Choose a home.')).toBeVisible();
    await expectAccessible(page);
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByLabel('Phone').fill('(408) 555-0177');
    await dialog.getByLabel('Email').fill(email);
    await dialog.getByLabel('Search by address').fill('almaden');
    await expect(dialog.getByRole('radio')).toHaveCount(1);
    await dialog.getByText('88 Almaden Ct').click();
    await dialog.getByRole('button', { name: 'Add client' }).click();
    const row = await openMessage(page, name);
    await expect(info.getByRole('radio', { name: 'Contacted' })).toBeChecked();

    // Mẫu trả lời: khách chưa đồng ý nhận tin nhắn nên không có nút nhắn tin.
    const reply = row.getByLabel(`Write a reply to ${name}`);
    const send = row.getByRole('button', { name: 'Send', exact: true });
    await row.getByRole('button', { name: 'Templates' }).click();
    await page.getByRole('option', { name: 'Offer a visit' }).click();
    await expect(reply).toHaveValue(/88 Almaden Ct[^]*Which days/);
    // Lưu câu của mình: tên khách và địa chỉ đổi theo người đang trả lời. Đang viết thì nối thêm, không xoá.
    const picker = page.getByRole('dialog', { name: 'Templates' });
    await reply.fill(`${name}: parking for 88 Almaden Ct is free ${stamp}`);
    await row.getByRole('button', { name: 'Templates' }).click();
    await picker.getByRole('button', { name: 'Save what you wrote' }).click();
    await expect(page.getByText('Saved. You can find it under Templates.')).toBeVisible();
    const { data: savedTexts } = (await (
      await page.request.get('http://localhost:4100/api/v1/saved-replies')
    ).json()) as { data: { text: string }[] };
    expect(savedTexts[0]?.text).toBe(`{name}: parking for {address} is free ${stamp}`);
    await reply.fill('');
    await expect(reply).toHaveValue('');
    await reply.press('/');
    await expect(picker.getByRole('option', { name: `is free ${stamp}` })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Enter');
    await expect(reply).toHaveValue(new RegExp(`^${name}: parking for 88 Almaden Ct.* ${stamp}$`));
    await expect(reply).toBeFocused();
    await reply.pressSequentially(' and/or street');
    await expect(reply).toHaveValue(/ and\/or street$/);
    await row.getByRole('button', { name: 'Templates' }).click();
    await picker.getByRole('option', { name: 'Check in' }).click();
    await expect(reply).toHaveValue(/street\n\nI wanted to check in/);
    await row.getByRole('button', { name: 'Templates' }).click();
    await picker.getByRole('button', { name: 'Remove texts' }).click();
    await expectAccessible(page);
    await picker
      .getByRole('button', { name: new RegExp(`^Delete saved text: .*${stamp}`) })
      .click();
    await expect(picker.getByText(`is free ${stamp}`)).toHaveCount(0);
    await page.keyboard.press('Escape');
    // Khách không cho nhắn tin: không có bảng "More", nút chép chỉ hiện khi đã viết.
    await expect(row.getByRole('button', { name: `More ways to answer ${name}` })).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Copy text' })).toBeVisible();
    await reply.fill('');
    await expect(row.getByRole('button', { name: 'Copy text' })).toHaveCount(0);
    await reply.fill(`Saturday works.\nSee you ${stamp}`);
    await send.click();
    await expect(row.getByText('Saturday works.')).toBeVisible();
    await expect(reply).toHaveValue('');
    const mail = await textFromMail(page, email, 'About', 100_000);
    expect(mail).toContain(`See you ${stamp}`);
    expect(mail).toContain('/chat?token=');
    await page.reload();
    await expect(row.getByText('Saturday works.')).toBeVisible();

    // Điện thoại: lời dài cuộn trong khung, tên khách và ô trả lời đứng yên, về đầu bằng một nút.
    await page.setViewportSize({ width: 375, height: 740 });
    await reply.fill(Array.from({ length: 60 }, (_, index) => `Line ${index + 1}`).join('\n'));
    await send.click();
    await expect(reply).toHaveValue('');
    await expect(row.getByRole('listitem').filter({ hasText: 'Line 60' })).toBeInViewport();
    expect((await row.boundingBox())!.height).toBeLessThan(740);
    await expect(reply).toBeInViewport();
    await expectAccessible(page);
    const toStart = row.getByRole('button', { name: 'Go to the start of the conversation' });
    await toStart.click();
    await expect(row.getByRole('listitem').first()).toBeInViewport();
    await expect(reply).toBeInViewport();
    await expect(toStart).toHaveCount(0);
    await page.setViewportSize(WIDE);

    // Mất mạng thì báo rõ và chữ đã viết còn nguyên.
    const replies = '**/api/v1/leads/*/replies';
    await page.route(replies, (route) => route.abort());
    await reply.fill('Do not lose me');
    await send.click();
    await expect(row.getByRole('alert')).toContainText('Your message did not go out');
    await expect(reply).toHaveValue('Do not lose me');
    await page.unroute(replies);
    // Sang chỗ khác rồi quay lại cũng không mất chữ đang viết.
    await page.getByRole('link', { name: 'Sellers' }).click();
    await expect(page).toHaveURL(/tab=sellers/);
    await page.getByRole('link', { name: 'Buyers' }).click();
    await openMessage(page, name);
    await expect(reply).toHaveValue('Do not lose me');

    // Hẹn gọi lại hôm nay thì khách hiện ngay ở mục "Call back today".
    await info.getByRole('button', { name: `Set a call-back day for ${name}` }).click();
    await expectAccessible(page);
    const today = await page.getByLabel('Or pick a day').getAttribute('min');
    await page.getByLabel('Or pick a day').fill(today!);
    const reminded = page.waitForResponse(
      (response) => response.request().method() === 'PATCH' && response.ok(),
    );
    await page.getByRole('button', { name: 'Set this day' }).click();
    await reminded;
    await page.getByRole('button', { name: /^Call back today/ }).click();
    await expect(page).toHaveURL(/\?due=today$/);
    await openMessage(page, name);

    await row.getByRole('button', { name: `Set visit time with ${name}` }).click();
    await expectAccessible(page);
    await dialog.getByLabel('Another time').fill('14:30');
    await dialog.getByRole('button', { name: 'Save and make a link' }).click();
    await expect(page.getByText(`We emailed this link to ${email}.`)).toBeVisible();
    const link = await page.getByLabel('Link for the client').inputValue();
    expect(await linkFromMail(page, email, 'Your visit to')).toBe(link);
    await page.keyboard.press('Escape');
    await expect(row).toContainText('2:30 PM');
    await expect(row).toContainText('Waiting for the client to confirm');
    await expectAccessible(page);

    const client = await (await browser.newContext()).newPage();
    const response = await client.goto(link);
    expect(response?.headers()['content-security-policy']).toContain("'nonce-");
    expect(response?.headers()['cache-control']).toContain('no-store');
    await expect(client.getByRole('main').getByRole('heading', { level: 2 })).toContainText(
      '2:30 PM',
    );
    await expect(client.getByRole('main')).not.toContainText(name);
    await expectAccessible(client);
    await client.getByRole('button', { name: 'Ask for another time' }).click();
    await client.getByLabel('What times work for you?').fill('After 5 pm');
    await client.getByRole('button', { name: 'Send to the agent' }).click();
    await expect(client.getByText('We told the agent.')).toBeVisible();
    // Agent đang mở tin này thấy ngay từng câu trả lời, không tải lại trang.
    await expect(row).toContainText('After 5 pm');
    await client.getByRole('button', { name: 'This time works' }).click();
    await expect(client.getByText('You are all set.')).toBeVisible();
    await expect(row).toContainText('Client confirmed');
    const started = client.waitForEvent('download');
    await client.getByRole('link', { name: 'Add to calendar', exact: true }).click();
    const calendar = await readFile(await (await started).path(), 'utf8');
    expect(calendar).toContain('BEGIN:VCALENDAR');
    expect(calendar).toContain('88 Almaden Ct');
    await client.setViewportSize({ width: 360, height: 740 });
    await expectAccessible(client);
    for (const locale of ['', '/tl', '/ar']) {
      await client.goto(link.replace(':3100/', `:3100${locale}/`));
      await expect(client.getByRole('main').getByRole('heading', { level: 2 })).toBeVisible();
      expect(await sidewaysScroll(client)).toBe(0);
    }
    await linkFromMail(page, 'agent@example.com', 'Visit confirmed');
    await page.reload();
    await expect(row).toContainText('Client confirmed');
    await page.setViewportSize({ width: 360, height: 740 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);
    // Điện thoại: mở tin thì thay danh sách, nút Back trả lại danh sách.
    // Vừa tải lại trang: bấm trước khi JavaScript nạp xong thì mất cú bấm nên thử lại.
    await expect(async () => {
      await row.getByRole('button', { name: 'All messages' }).click({ timeout: 1000 });
      await expect(row).toBeHidden({ timeout: 2000 });
    }).toPass();
    const inList = page.getByRole('listitem').getByRole('button').filter({ hasText: name });
    await expect(inList).toBeFocused();
    await inList.click();
    await expect(row).toBeFocused();
    await page.goBack();
    await expect(row).toBeHidden();
    await page.goto('/account/overview');
    await expect(page.getByRole('heading', { name: 'Call back today' })).toBeVisible();

    // Lịch tháng: bấm hôm nay thì thấy cuộc gọi lại, nút Back đóng hộp.
    await page.goto('/account/calendar');
    const main = page.getByRole('main');
    const todayCell = main.locator('[data-today]').getByRole('button');
    const dayBox = page.getByRole('dialog');
    const day = dayBox.getByRole('listitem');
    await expect(todayCell).toHaveAccessibleName(/things? to do/);
    // Điện thoại: các ngày có việc còn xếp thành danh sách dưới lịch.
    await expect(
      main
        .getByRole('listitem')
        .getByRole('button')
        .filter({ hasText: 'Call back a buyer' })
        .first(),
    ).toBeVisible();
    await todayCell.click();
    await expect(page).toHaveURL(/\?day=\d{4}-\d{2}-\d{2}$/);
    await expect(day.filter({ hasText: name })).toContainText('Call back a buyer');
    await expectAccessible(page);
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    await page.goBack();
    await expect(dayBox).toBeHidden();
    await expectAccessible(page);

    // Máy tính: ghi chú vừa thêm nằm ngay trong ô ngày, không phải mở ra mới thấy.
    await page.setViewportSize({ width: 1280, height: 900 });
    await main.getByRole('button', { name: 'Next month' }).click();
    // Không vẽ tuần chỉ toàn ngày của tháng khác.
    await expect(main.getByRole('row').last()).toContainText(/2[89]|3[01]/);
    await main.getByRole('gridcell').getByRole('button').nth(20).click();
    const note = `Pick up keys ${stamp}`;
    await dayBox.getByLabel('Add your own note').fill(note);
    await dayBox.getByLabel('Time (optional)').fill('09:15');
    await dayBox.getByRole('button', { name: 'Add note' }).click();
    await expect(day.filter({ hasText: note })).toContainText('9:15 AM');
    await expect(dayBox.getByLabel('Add your own note')).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(dayBox).toBeHidden();
    const cell = main.getByRole('gridcell').getByRole('button').filter({ hasText: note });
    await expect(cell).toContainText('9:15 AM');
    await expectAccessible(page);
    await cell.click();
    await dayBox.getByRole('button', { name: `Delete note: ${note}` }).click();
    await expect(day.filter({ hasText: note })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(cell).toHaveCount(0);
    await main.getByRole('button', { name: 'Go to today' }).click();
    await todayCell.click();
    await day.filter({ hasText: name }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  });
});

test('an agent sends a client a set of homes, and sees which ones the client likes', async ({
  page,
  browser,
}) => {
  test.slow();
  const stamp = Date.now();
  const name = `Picky ${stamp}`;
  const email = `picky-${stamp}@example.com`;
  const overflow = (target: Page) =>
    target.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await logInAsAgent(page);
  await page.goto('/account/inbox');
  await page.getByRole('button', { name: 'Add client' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill(name);
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Search by address').fill('almaden');
  await expect(dialog.getByRole('radio')).toHaveCount(1);
  await dialog.getByText('88 Almaden Ct').click();
  await dialog.getByRole('button', { name: 'Add client' }).click();
  const opened = await openMessage(page, name);
  // Laptop: thông tin khách nằm trong ngăn kéo.
  await opened.getByRole('button', { name: 'Client info' }).click();
  await expect(dialog.getByRole('button', { name: `Copy email ${email}` })).toBeVisible();
  await expect(dialog.getByRole('radio', { name: 'Contacted' })).toBeChecked();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Send homes' }).click();
  await dialog.getByRole('button', { name: 'Send homes' }).click();
  await expect(dialog.getByText('Choose at least one home.')).toBeVisible();
  for (const [text, address] of [
    ['willow', '123 Willow Glen Way'],
    ['almaden', '88 Almaden Ct'],
  ] as const) {
    await dialog.getByLabel('Search by address').fill(text);
    await expect(dialog.getByRole('checkbox')).toHaveCount(1);
    await dialog.getByRole('checkbox', { name: new RegExp(address) }).check();
  }
  await expect(dialog.getByText('Homes to send: 2 of 10')).toBeVisible();
  await dialog.getByLabel('Message to the client (optional)').fill('Both have a big yard.');
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Send homes' }).click();
  // Gửi xong là xong: không có bước chép link, nhà nằm ngay trong cuộc trò chuyện.
  await expect(page.getByText('Homes sent', { exact: true })).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Link for the client')).toHaveCount(0);
  const link = await linkFromMail(page, email, 'picked homes for you');
  const turn = page.getByRole('listitem').filter({ hasText: 'Both have a big yard.' }).last();
  await expect(turn).toContainText('2 homes');
  await expect(page.getByText('The client has not seen these yet')).toBeVisible();

  const client = await (await browser.newContext()).newPage();
  const response = await client.goto(link);
  expect(response?.headers()['content-security-policy']).toContain("'nonce-");
  expect(response?.headers()['cache-control']).toContain('no-store');
  await expect(client.getByText('Both have a big yard.')).toBeVisible();
  await expect(client.getByRole('main')).not.toContainText(name);
  await expectAccessible(client);
  const willow = client.getByRole('group', { name: /123 Willow Glen Way/ });
  const almaden = client.getByRole('group', { name: /88 Almaden Ct/ });
  const saved = () =>
    client.waitForResponse((answer) => answer.url().endsWith('/homes-for-you/opinion'));
  for (const button of [
    willow.getByRole('button', { name: 'I like it' }),
    almaden.getByRole('button', { name: 'Not for me' }),
  ]) {
    const done = saved();
    await button.click();
    expect((await done).status()).toBe(204);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(client.getByText('Your agent can see your answers.')).toBeVisible();
  await expectAccessible(client);
  await client.reload();
  await expect(willow.getByRole('button', { name: 'I like it' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await client.setViewportSize({ width: 360, height: 740 });
  for (const locale of ['', '/tl', '/ar']) {
    await client.goto(link.replace(':3100/', `:3100${locale}/`));
    // Ảnh của mỗi thẻ cũng là một nhóm nút, nên chỉ đếm nhóm có nút trả lời.
    const answers = client.getByRole('group').filter({ has: client.locator('[aria-pressed]') });
    await expect(answers).toHaveCount(2);
    expect(await overflow(client)).toBeLessThanOrEqual(0);
  }

  const back = await linkFromMail(page, 'agent@example.com', 'looked at the homes you sent');
  await page.goto(back);
  await expect(page.getByText('The client has seen these')).toBeVisible();
  const sent = page.getByRole('region', { name });
  await expect(
    sent.getByRole('listitem').filter({ hasText: '123 Willow Glen Way' }).last(),
  ).toContainText('Likes it');
  await expect(
    sent.getByRole('listitem').filter({ hasText: '88 Almaden Ct' }).last(),
  ).toContainText('Not for them');
  await page.setViewportSize({ width: 360, height: 740 });
  await expectAccessible(page);
  expect(await overflow(page)).toBeLessThanOrEqual(0);

  await page.goto('/account/inbox/nobody');
  await expect(page.getByText('We could not find this client')).toBeVisible();
});

test('an edited home asks before leaving, and its public page offers the agent an edit button', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await logInAsAgent(page);
  await page.getByRole('link', { name: 'Edit 123 Willow Glen Way' }).click();
  const price = page.getByLabel('Price ($)');
  const saved = await price.inputValue();
  const bar = page.getByRole('navigation', { name: 'Account' });
  const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' });
  await expect(async () => {
    await price.fill('1');
    await bar.getByRole('link', { name: 'Calendar' }).click();
    await expect(ask).toBeVisible({ timeout: 2000 });
  }).toPass();
  await expectAccessible(page);
  await ask.getByRole('button', { name: 'Keep editing' }).click();
  await expect(price).toHaveValue('1');
  // Trả lại như cũ thì đi luôn, không hỏi.
  await price.fill(saved);
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeInViewport();
  await page.getByRole('link', { name: 'View on the site' }).click();
  await expect(page).toHaveURL(/\/123-willow-glen-way-95125\//);
  await expect(page.getByRole('heading', { name: 'You look after this home' })).toBeVisible();
  await expect(page.getByLabel('Your name')).toHaveCount(0);
  await page.getByRole('link', { name: 'Edit this home' }).click();
  await expect(page).toHaveURL(/\/account\/homes\/[a-z0-9]+$/);
  // Tiếng Tagalog dài nhất: hàng nút và thanh lưu vẫn vừa màn hình.
  await page.goto(`/tl${new URL(page.url()).pathname}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('form button[type="submit"]').first()).toBeVisible();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});

test('a home form keeps what was typed, and a home can be copied and repriced from the list', async ({
  page,
}) => {
  const street = `${Date.now()} Draft Way`;
  await logInAsAgent(page);
  await page.getByRole('link', { name: 'Add a home' }).click();
  await page.getByLabel('Price ($)').fill('510000');
  await page.getByLabel('Street address and unit').fill(street);
  await pick(page, 'Home type', 'Condo');
  // Rời trang ngay, chưa kịp tự lưu theo nhịp.
  await page.getByRole('link', { name: 'All homes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Manage homes' })).toBeVisible();
  await page.goto('/account/homes/new');
  await expect(page.getByText('We brought back what you typed last time.')).toBeVisible();
  await expect(page.getByLabel('Price ($)')).toHaveValue('510000');
  await expect(page.getByLabel('Street address and unit')).toHaveValue(street);
  await expect(page.getByRole('combobox', { name: 'Home type' })).toContainText('Condo');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByLabel('Price ($)')).toHaveValue('');
  await page.reload();
  await expect(page.getByLabel('Price ($)')).toHaveValue('');
  await expect(page.getByText('We brought back')).toHaveCount(0);

  await page.goto('/account/homes');
  await page.getByRole('link', { name: 'Edit 123 Willow Glen Way' }).click();
  await page.getByRole('link', { name: 'Add a similar home' }).click();
  await expect(page.getByText('Copied from 123 Willow Glen Way.')).toBeVisible();
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('San Jose');
  await expect(page.getByLabel('Street address and unit')).toHaveValue('');
  await page.getByLabel('Street address and unit').fill(street);
  await page.getByRole('button', { name: 'Add home' }).click();
  await page.getByLabel('Latitude').fill('37.3');
  await page.getByLabel('Longitude').fill('-121.9');
  await page.getByRole('button', { name: 'Add home' }).click();
  await expect(page).toHaveURL(/#photos$/);

  await page.goto('/account/homes');
  const row = page.locator('#content').getByRole('listitem').filter({ hasText: street });
  await row.getByRole('button', { name: `Change price and status of ${street}` }).click();
  const editor = page.getByRole('dialog');
  await editor.getByLabel('Price ($)').fill('free');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor.getByText('Enter a price in whole dollars.')).toBeVisible();
  await editor.getByLabel('Price ($)').fill('$499,000');
  await pick(page, 'Status', 'Pending');
  await expectAccessible(page);
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor).toBeHidden();
  await expect(row).toContainText('$499,000');
  await expect(row).toContainText('Pending');
  await row.getByRole('button', { name: `Remove ${street}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(row).toHaveCount(0);
});

test('a manager adds homes from a spreadsheet, then changes several at once', async ({ page }) => {
  const stamp = Date.now();
  await logInAsManager(page);
  await expect(page).toHaveURL(/\/account\/homes$/);
  const main = page.getByRole('main');
  await main.getByRole('button', { name: 'Spreadsheet' }).click();
  const dialog = page.getByRole('dialog');

  const saving = page.waitForEvent('download');
  await dialog.getByRole('button', { name: /^Download \d+ homes$/ }).click();
  const homesPath = await (await saving).path();
  const homes = await readSheet(homesPath);
  expect(homes[0]?.slice(0, 5)).toEqual(['Address', 'City', 'State', 'ZIP', 'Price']);
  expect(homes.map(([address]) => address)).toContain('123 Willow Glen Way');

  const templating = page.waitForEvent('download');
  await dialog.getByRole('link', { name: 'Template' }).click();
  const [columns = []] = await readSheet(await (await templating).path());
  const template = columns.join(',');
  const home = (index: number) =>
    `${stamp} Sheet St ${index},Marfa,TX,79843,"$300,00${index}",Condo,,2,1,900,,1990,,,Bright,30.31,-104.02`;
  const choose = async (csv: string) => {
    const chooser = page.waitForEvent('filechooser');
    await dialog.getByRole('button', { name: 'Choose file' }).click();
    await (
      await chooser
    ).setFiles({ name: 'homes.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  };
  // File Excel vừa tải về đưa lên lại được, và mọi nhà trong đó đều đã có.
  const excelChooser = page.waitForEvent('filechooser');
  await dialog.getByRole('button', { name: 'Choose file' }).click();
  await (
    await excelChooser
  ).setFiles({
    name: 'homes.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await readFile(homesPath),
  });
  await expect(dialog.getByText('0 homes are ready to add.')).toBeVisible();

  await choose('not,the,template');
  await expect(dialog.getByText('We could not read this file.')).toBeVisible();
  const csv = [template, home(1), home(2), 'No Price St,Marfa,TX,79843,,Condo,,2,1'].join('\r\n');
  await choose(csv);
  await expect(dialog.getByText('2 homes are ready to add.')).toBeVisible();
  await expect(dialog.getByText('Check these columns: Price')).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Add 2 homes' }).click();
  await expect(dialog.getByText('2 homes added.')).toBeVisible();
  await choose(csv);
  await expect(dialog.getByText('You already have a home at this address.')).toHaveCount(2);
  await page.keyboard.press('Escape');

  await pick(page, 'Needs work', 'Missing photos');
  await expect(page).toHaveURL(/needs=photos/);
  await main.getByRole('searchbox').fill(`${stamp} Sheet`);
  await expect(page).toHaveURL(new RegExp(`text=${stamp}`));
  await expect(main.getByText('1–2 of 2')).toBeVisible();
  const rows = main.getByRole('list').last().getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await main.getByRole('checkbox', { name: `Select ${stamp} Sheet St 1` }).check();
  const bar = page.getByRole('region', { name: 'Selected homes' });
  await expect(bar).toContainText('1 home selected');
  await main.getByRole('checkbox', { name: 'Select all 2 homes on this page' }).check();
  await expect(bar).toContainText('2 homes selected');
  await expectAccessible(page);

  await bar.getByRole('button', { name: 'Status' }).click();
  await pick(page, 'New status', 'Pending');
  await page.getByRole('button', { name: 'Update 2 homes' }).click();
  await expect(page.getByText('2 homes are now: Pending.')).toBeVisible();
  await expect(bar).toHaveCount(0);
  await expect(rows.filter({ hasText: 'Pending' })).toHaveCount(2);

  await main.getByRole('checkbox', { name: 'Select all 2 homes on this page' }).check();
  await bar.getByRole('button', { name: 'Agent' }).click();
  await page.getByRole('dialog').getByRole('combobox', { name: 'Agent' }).click();
  await page.getByRole('option', { name: 'Demo Agent', exact: true }).click();
  await page.getByRole('button', { name: 'Update 2 homes' }).click();
  await expect(rows.filter({ hasText: 'Agent: Demo Agent' })).toHaveCount(2);

  await page.setViewportSize({ width: 360, height: 740 });
  await main.getByRole('checkbox', { name: 'Select all 2 homes on this page' }).check();
  await expectAccessible(page);
  await bar.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('2 homes removed.')).toBeVisible();
  await expect(rows.filter({ hasText: 'Sheet St' })).toHaveCount(0);
});

test('an agent prints a flyer, and an open house guest signs in by scanning', async ({ page }) => {
  const stamp = Date.now();
  await logInAsAgent(page);
  await page.goto('/account/homes?text=almaden');
  await page.getByRole('main').getByRole('link', { name: 'Edit 88 Almaden Ct' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Print a flyer' }).click();
  const sheet = page.getByRole('article');
  await expect(sheet.getByRole('heading', { name: '88 Almaden Ct' })).toBeVisible();
  await expect(sheet).toContainText('Equal Housing Opportunity');
  await expect(sheet.getByRole('img', { name: 'QR code' })).toBeVisible();
  await expectAccessible(page);

  // In ra chỉ còn tờ giấy, vừa đúng một trang.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('banner')).toBeHidden();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  const pdf = (await page.pdf({ format: 'Letter' })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  await page.emulateMedia({ media: null });

  await page.getByRole('link', { name: 'Open house sign' }).click();
  await expect(sheet.getByText('Scan to sign in and ask questions')).toBeVisible();
  const homePath = '/homes/ca/san-jose/88-almaden-ct/';
  const listingId = new URL(page.url()).pathname.split('/').at(-2);
  await page.goto(`${homePath}${listingId}#open-house`);
  await expect(page.getByRole('heading', { name: 'Welcome to the open house' })).toBeInViewport();
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue(
    'I visited the open house.',
  );
  await page.getByLabel('Your name').fill(`Guest ${stamp}`);
  await page.getByLabel('Email').fill(`guest-${stamp}@example.com`);
  await page.getByLabel('Phone (optional)').fill('(408) 555-0100');
  await page.getByRole('checkbox', { name: /^I agree to be contacted/ }).check();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status')).toBeVisible();

  await page.setViewportSize(WIDE);
  await page.goto(`/account/inbox?text=${stamp}`);
  await expect(page.getByRole('main')).toContainText('I visited the open house.');
  await expect(clientInfo(page).getByRole('link', { name: /555.*0100/ })).toBeVisible();
});

test('the bell tells a buyer about a price drop, once', async ({ page, browser }) => {
  const API = 'http://localhost:4100/api/v1';
  const headers = { origin: 'http://localhost:3100' };
  const agent = await (await browser.newContext()).newPage();
  await logInAsAgent(agent);
  const found = await agent.request.get(`${API}/listings/managed?text=almaden`);
  const [home] = ((await found.json()) as { data: { id: string }[] }).data;
  if (!home) throw new Error('88 Almaden Ct is missing');
  /** Giá trong dữ liệu mẫu. Đặt lại trước khi thử, phòng khi lần chạy trước dừng giữa chừng. */
  const SEED_PRICE = 1_120_000;
  const setPrice = (priceUsd: number) =>
    agent.request.patch(`${API}/listings/${home.id}`, { headers, data: { priceUsd } });

  await logIn(page, 'buyer@example.com');
  await expect(page).not.toHaveURL(/login/);
  await page.request.put(`${API}/saved-homes/${home.id}`, { headers });
  await setPrice(SEED_PRICE);
  expect((await setPrice(SEED_PRICE - 5000)).ok()).toBe(true);

  await page.goto('/');
  await page.getByRole('button', { name: /^Notifications, \d+ new$/ }).click();
  const panel = page.getByRole('dialog', { name: 'Notifications' });
  await expect(panel.getByRole('link').first()).toContainText('88 Almaden Ct dropped $5,000');
  await expectAccessible(page);
  await expect(panel.getByRole('link').first()).toContainText('Unread');
  await panel.getByRole('link').first().click();
  await expect(page).toHaveURL(/88-almaden-ct/);
  await page.reload();
  // Mở chuông thì hết số, còn từng việc chỉ thành đã đọc khi bấm vào hoặc đánh dấu tất cả.
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await expect(panel.getByRole('link').first()).not.toContainText('Unread');
  const readAll = panel.getByRole('button', { name: 'Mark all as read' });
  if (await readAll.isEnabled()) await readAll.click();
  await panel.getByRole('button', { name: /^Unread/ }).click();
  await expect(panel).toContainText('You have read everything.');
  await expectAccessible(page);

  await setPrice(SEED_PRICE);
  await page.request.delete(`${API}/saved-homes/${home.id}`, { headers });
});

test('a manager shares new clients and marks time off', async ({ page }) => {
  await logInAsManager(page);
  await expect(page).not.toHaveURL(/login/);
  const share = page.getByRole('checkbox', { name: 'Share new clients automatically' });
  // Bấm trước khi trang nạp xong JavaScript thì mất cú bấm: tải lại xem đã lưu thật chưa, chưa thì làm lại.
  const saveBrokerage = (isOn: boolean) =>
    expect(async () => {
      await page.goto('/account/brokerage');
      await share.setChecked(isOn);
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText('Brokerage details saved.').first()).toBeVisible();
      await page.reload();
      await expect(share).toBeChecked({ checked: isOn, timeout: 2_000 });
    }).toPass({ timeout: 25_000 });
  await saveBrokerage(true);
  await expectAccessible(page);

  await page.goto('/account/staff');
  await page.getByRole('link', { name: 'Demo Agent', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Demo Agent' })).toBeVisible();
  const profile = page.url();
  await page.getByRole('button', { name: 'Set time off' }).click();
  const off = page.getByRole('dialog', { name: 'Time off' });
  const lastDay = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  await off.getByLabel('Last day off').fill(lastDay);
  await expectAccessible(page);
  await off.getByRole('button', { name: 'Save time off' }).click();
  await expect(page.getByRole('button', { name: /^Off until / })).toBeVisible();
  // Agent của nhà nghỉ thì khách mới tới người khác.
  const homes = await page.request.get('http://localhost:4100/api/v1/listings?limit=50');
  const [home] = (
    (await homes.json()) as { data: { id: string; addressLine: string }[] }
  ).data.filter(({ addressLine }) => addressLine === '88 Almaden Ct');
  /** Gửi tin về nhà của agent đang xét, rồi trả ô "Handled by" của tin đó trong hộp thư. */
  const handlerOf = async (name: string, visit: object = {}) => {
    const sent = await page.request.post('http://localhost:4100/api/v1/leads', {
      headers: { origin: 'http://localhost:3100' },
      data: {
        listingId: home?.id,
        name,
        email: 'shared@example.com',
        turnstileToken: 'test',
        ...visit,
      },
    });
    expect(sent.ok()).toBe(true);
    await page.setViewportSize(WIDE);
    await page.goto('/account/inbox');
    await openMessage(page, name);
    return clientInfo(page).getByRole('combobox', { name: /^Handled by/ });
  };
  const handler = await handlerOf(`Shared ${Date.now()}`);
  // Ai ít khách nhất thì nhận, tên nào cũng được miễn là đã có người.
  await expect(handler).toHaveText(/\S/);
  await expect(handler).not.toContainText('Nobody yet');
  await expect(handler).not.toContainText('Demo Agent');
  await page.goto(profile);
  await page.getByRole('button', { name: 'Back at work' }).click();
  await expect(page.getByRole('button', { name: 'Set time off' })).toBeVisible();

  // Hẹn trước một kỳ nghỉ nhiều ngày có người trực thay, rồi huỷ.
  const later = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  await page.getByRole('button', { name: 'Set time off' }).click();
  await off.getByLabel('First day off').fill(later(3));
  await off.getByLabel('Last day off').fill(later(9));
  await off.getByRole('combobox', { name: 'Who covers' }).click();
  await page.getByRole('option', { name: 'Demo Manager' }).click();
  await off.getByRole('button', { name: 'Save time off' }).click();
  await expect(page.getByRole('button', { name: /^Off .+ to .+/ })).toBeVisible();
  await expect(page.getByText('Demo Manager covers these days.')).toBeVisible();
  // Hôm nay agent còn làm, nhưng khách muốn xem nhà vào ngày họ nghỉ.
  const visit = { tourDate: later(5), tourPart: 'morning' };
  await expect(await handlerOf(`Visit ${Date.now()}`, visit)).toContainText('Demo Manager');
  await page.goto(profile);
  await page.getByRole('button', { name: 'Cancel time off' }).click();
  await expect(page.getByRole('button', { name: 'Set time off' })).toBeVisible();
  await saveBrokerage(false);
});

test('a manager records why a buyer left', async ({ page }) => {
  await logInAsManager(page);
  await expect(page).not.toHaveURL(/login/);
  await page.setViewportSize(WIDE);
  await page.goto('/account/inbox');
  // Khách hỏi nhiều căn thì mỗi căn một phần riêng: làm với căn mới nhất.
  const lead = clientInfo(page).locator('details').first();
  const outcome = lead.getByRole('combobox', { name: /^What happened with/ });
  // Bấm trước khi trang nạp xong JavaScript thì mất cú bấm nên thử lại.
  await expect(async () => {
    await lead.getByText('Closed', { exact: true }).click();
    await expect(outcome).toBeVisible({ timeout: 2000 });
  }).toPass();
  await outcome.click();
  await page.getByRole('option', { name: 'Price too high' }).click();
  await expect(lead.getByRole('combobox', { name: /^What happened with/ })).toContainText(
    'Price too high',
  );
  await expectAccessible(page);
  await page.reload();
  await expect(lead.getByRole('combobox', { name: /^What happened with/ })).toContainText(
    'Price too high',
  );

  await page.goto('/account/overview');
  const results = page.locator('section').filter({ hasText: 'How buyers ended up' }).last();
  await expect(results.getByRole('listitem').filter({ hasText: 'Price too high' })).toBeVisible();
  await expectAccessible(page);

  // Mở lại thì kết quả mất.
  await page.goto('/account/inbox');
  await lead.getByText('Contacted', { exact: true }).click();
  await expect(lead.getByRole('combobox', { name: /^What happened with/ })).toBeHidden();
});

test('an agent starts with their own homes, and the account menu repeats nothing', async ({
  page,
}) => {
  await logIn(page, 'agent2@example.com');
  await expect(page).toHaveURL(/\/account\/homes$/);
  const homes = page.getByRole('main').getByRole('listitem');
  await expect(homes.filter({ hasText: '2201 Barton Springs Rd' })).toContainText(/\d+ saves?/);
  await expect(homes.filter({ hasText: '88 Almaden Ct' })).toHaveCount(0);

  // Nhà của đồng nghiệp chỉ để xem: không sửa được, không thấy bao nhiêu khách quan tâm.
  await pick(page, 'Agent', 'All homes');
  await expect(page).toHaveURL(/agent=all/);
  const colleague = homes.filter({ hasText: '88 Almaden Ct' });
  await expect(colleague).toContainText('Demo Agent');
  await expect(colleague).not.toContainText(/\d+ (saves?|messages?)/);
  await expect(colleague.getByRole('button')).toHaveCount(0);
  await expectAccessible(page);

  const menu = page.getByRole('button', { name: 'Your account menu' });
  const panel = page.getByRole('dialog', { name: 'Your account menu' });
  await menu.click();
  await expect(panel.getByRole('link')).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Log out' })).toBeVisible();
  await page.goto('/');
  await menu.click();
  await expect(panel.getByRole('link')).toHaveText(['Workspace', 'Your account']);
});

test('a home owner follows the sale: asks for a price, chats with the agent, sees the numbers', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const address = `${Date.now()} Seller Ln, Austin, TX`;
  const homes = 'http://localhost:4100/api/v1/listings?limit=1';
  const home = (await (await page.request.get(homes)).json()).data[0] as ListingCard;

  // Chưa đăng nhập thì được mời đăng nhập, nhưng không bắt buộc.
  await page.goto('/sell');
  await expect(page.getByText(/Log in before you send it/)).toBeVisible();
  await expectAccessible(page);
  await logIn(page, 'buyer@example.com');
  await expect(page).toHaveURL(/\/account\/saved$/);

  await page.goto('/sell');
  await expect(page.getByText(/Log in before you send it/)).toHaveCount(0);
  const form = page.getByRole('main');
  await form.getByRole('textbox').first().fill(address);
  await form.getByLabel(/phone/i).fill('(408) 555-0100');
  await form.getByRole('checkbox').check();
  await form.getByRole('button', { name: 'Request a price' }).click();
  await form.getByRole('link', { name: 'Follow your request' }).click();
  await expect(page).toHaveURL(/\/account\/selling\?message=/);
  const sale = page
    .getByRole('region')
    .filter({ has: page.getByRole('heading', { name: address }) });
  const steps = sale.getByRole('list', { name: 'Where your sale stands' });
  await expect(steps).toContainText('An agent takes it on');
  await expectAccessible(page);

  // Quản lý nhận chuông, trả lời ngay trên web rồi gắn căn nhà đã đăng.
  const manager = await (await browser.newContext({ viewport: WIDE })).newPage();
  await logInAsManager(manager);
  await expect(manager).toHaveURL(/\/account\/homes$/);
  await manager.getByRole('button', { name: /^Notifications/ }).click();
  await manager
    .getByRole('link', { name: /A home owner asked/ })
    .first()
    .click();
  await expect(manager).toHaveURL(/tab=sellers&message=/);
  const request = manager.getByRole('region', { name: address });
  const answer = `I can visit on Friday. ${Date.now()}`;
  await request.getByLabel('Message to the owner').fill(answer);
  await request.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(request.getByRole('listitem').filter({ hasText: answer })).toBeVisible();
  await pick(manager, `Handled by: ${address}`, 'Demo Manager');
  await expect(manager.getByText(`Demo Manager now handles ${address}`)).toBeVisible();
  await expectAccessible(manager);

  // Chủ nhà đang mở trang thì thấy ngay, viết lại, bên kia cũng thấy ngay.
  await expect(sale.getByRole('listitem').filter({ hasText: answer })).toBeVisible();
  await expect(steps).toContainText('Demo Manager is your agent');
  const back = `Friday works. ${Date.now()}`;
  await sale.getByLabel('Your message', { exact: true }).fill(back);
  await sale.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(request.getByRole('listitem').filter({ hasText: back })).toBeVisible();

  await request.getByRole('button', { name: 'Link the listed home' }).click();
  const dialog = manager.getByRole('dialog');
  await dialog.getByRole('searchbox').fill(home.addressLine);
  await expect(dialog.getByRole('radio')).toHaveCount(1);
  await dialog.getByRole('radio').check();
  await expectAccessible(manager);
  await dialog.getByRole('button', { name: 'Link the listed home' }).click();
  await expect(
    clientInfo(manager).getByRole('link', { name: new RegExp(home.addressLine) }),
  ).toBeVisible();

  // Một người lạ mở trang nhà hai lần chỉ tính một lượt xem.
  const visitor = await (await browser.newContext()).newPage();
  const counted = visitor.waitForResponse((response) => response.url().endsWith('/view'));
  await visitor.goto(listingPath(home));
  expect((await counted).status()).toBe(204);
  let again = 0;
  visitor.on('request', (sent) => (again += sent.url().endsWith('/view') ? 1 : 0));
  await visitor.reload();
  await expect(visitor.getByRole('heading', { level: 1 })).toBeVisible();
  await visitor.waitForLoadState('networkidle');
  expect(again).toBe(0);

  await expect(steps).toContainText('On the market');
  await sale.getByRole('link', { name: 'See how it is doing' }).click();
  await expect(page).toHaveURL(/\/account\/selling\/[^/]+$/);
  await expect(page.getByRole('heading', { level: 1, name: home.addressLine })).toBeVisible();
  await expect(page.getByText('Views', { exact: true }).first()).toBeVisible();
  await expectAccessible(page);

  await page.setViewportSize({ width: 360, height: 740 });
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  // Chân trang cũng có link này.
  await page.getByRole('main').getByRole('link', { name: 'Homes you are selling' }).click();
  await expect(sale.getByLabel('Your message', { exact: true })).toBeVisible();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  await expectAccessible(page);

  await manager.close();
  await visitor.close();
});
