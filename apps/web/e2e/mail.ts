import { expect, type Page } from '@playwright/test';

const MAILPIT = 'http://localhost:8025';

/** Link trong mail mới nhất gửi tới `email` có tiêu đề này, đọc từ Mailpit. */
export async function linkFromMail(page: Page, email: string, subject: string): Promise<string> {
  let text = '';
  await expect(async () => {
    const response = await page.request.get(`${MAILPIT}/view/latest.txt`, {
      params: { query: `to:"${email}" subject:"${subject}"` },
    });
    expect(response.ok()).toBe(true);
    text = await response.text();
  }).toPass({ timeout: 10_000 });
  return /https?:\S+/.exec(text)![0];
}

/** Đăng ký, xác minh email rồi đăng nhập như người dùng thật. */
export async function signUp(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/signup');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('main').getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByLabel('Your name').fill('Ann Lee');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Check your email to finish signing up.')).toBeVisible();
  await page.goto(await linkFromMail(page, email, 'Confirm your email'));
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await page.getByRole('main').getByRole('link', { name: 'Log in', exact: true }).click();
  await logIn(page, email, password);
  await expect(page).toHaveURL(/\/account\/saved$/);
}

/** Hai bước: email, rồi mật khẩu. Đang ở bước mật khẩu thì sửa lại email. */
export async function logIn(page: Page, email: string, password: string): Promise<void> {
  const main = page.getByRole('main');
  const edit = main.getByRole('button', { name: 'Edit email' });
  if (await edit.isVisible()) await edit.click();
  await main.getByLabel('Email', { exact: true }).fill(email);
  await main.getByRole('button', { name: 'Continue', exact: true }).click();
  await main.getByLabel('Password', { exact: true }).fill(password);
  await main.getByRole('button', { name: 'Log in', exact: true }).click();
}
